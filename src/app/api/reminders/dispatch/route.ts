import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { sendNotification } from "@/lib/channels";
import {
  computeNextRunAt,
  deferForQuietHours,
  quietHoursFromPrefs,
} from "@/lib/reminders";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Cron-facing dispatch endpoint. The scheduler (pg_cron / cron-job.org /
 * node-cron) just POSTs here every 5–15 minutes with the bearer secret —
 * ALL timezone/cron/quiet-hours intelligence lives in this handler, so the
 * scheduler is dumb and swappable with zero app-logic change.
 *
 * For each active reminder:
 *   next_run_at == null       → initialize from the cron (no send)
 *   next_run_at in quiet hrs  → defer next_run_at to the window's end
 *   next_run_at <= now        → send, log to notification_log, reschedule
 */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date();

  const { data: reminders, error } = await admin
    .from("reminders")
    .select("*")
    .eq("active", true)
    .or(`next_run_at.is.null,next_run_at.lte.${now.toISOString()}`)
    .limit(200);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const summary = { checked: reminders?.length ?? 0, initialized: 0, deferred: 0, sent: 0, failed: 0 };
  if (!reminders || reminders.length === 0) return NextResponse.json(summary);

  // quiet hours are per user — fetch each involved profile once
  const userIds = [...new Set(reminders.map((r) => r.user_id))];
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, notification_prefs")
    .in("id", userIds);
  const prefsByUser = new Map((profiles ?? []).map((p) => [p.id, p.notification_prefs]));

  for (const reminder of reminders) {
    try {
      if (!reminder.next_run_at) {
        await admin
          .from("reminders")
          .update({
            next_run_at: computeNextRunAt(
              reminder.schedule_cron,
              reminder.timezone,
              now
            ).toISOString(),
          })
          .eq("id", reminder.id);
        summary.initialized += 1;
        continue;
      }

      const quiet = quietHoursFromPrefs(prefsByUser.get(reminder.user_id));
      const deferredTo = deferForQuietHours(now, reminder.timezone, quiet);
      if (deferredTo > now) {
        await admin
          .from("reminders")
          .update({ next_run_at: deferredTo.toISOString() })
          .eq("id", reminder.id);
        summary.deferred += 1;
        continue;
      }

      const result = await sendNotification(
        reminder.channel,
        reminder.user_id,
        {
          title: reminder.title,
          body: reminder.body ?? undefined,
          url: (reminder.payload as { url?: string } | null)?.url,
        },
        admin
      );

      await admin.from("notification_log").insert({
        user_id: reminder.user_id,
        reminder_id: reminder.id,
        channel: reminder.channel,
        status: result.status,
        error: result.error ?? null,
      });

      await admin
        .from("reminders")
        .update({
          next_run_at: computeNextRunAt(
            reminder.schedule_cron,
            reminder.timezone,
            now
          ).toISOString(),
        })
        .eq("id", reminder.id);

      summary[result.status === "sent" ? "sent" : "failed"] += 1;
    } catch (err) {
      // A malformed cron or channel crash must never wedge the whole batch:
      // log it and deactivate the poisoned reminder.
      await admin.from("notification_log").insert({
        user_id: reminder.user_id,
        reminder_id: reminder.id,
        channel: reminder.channel,
        status: "failed",
        error: err instanceof Error ? err.message : String(err),
      });
      await admin.from("reminders").update({ active: false }).eq("id", reminder.id);
      summary.failed += 1;
    }
  }

  return NextResponse.json(summary);
}
