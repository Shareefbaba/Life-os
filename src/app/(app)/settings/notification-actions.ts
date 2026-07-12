"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { sendNotification } from "@/lib/channels";
import { computeNextRunAt, isValidCron } from "@/lib/reminders";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";

async function ownedClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return { supabase, userId: user.id };
}

const prefsSchema = z.object({
  telegram_chat_id: z.string().max(64).optional(),
  whatsapp_number: z
    .string()
    .regex(/^\+?\d{8,15}$/, "Use E.164 format, e.g. +919876543210")
    .optional()
    .or(z.literal("")),
  ntfy_topic: z.string().max(128).optional(),
  quiet_start: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  quiet_end: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
});

export async function updateNotificationPrefs(formData: FormData) {
  const parsed = prefsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  if (Boolean(v.quiet_start) !== Boolean(v.quiet_end)) {
    return { error: "Set both quiet-hours times, or neither" };
  }

  const { supabase, userId } = await ownedClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("notification_prefs")
    .eq("id", userId)
    .single();

  const prefs = {
    ...((profile?.notification_prefs as Record<string, unknown>) ?? {}),
    whatsapp_number: v.whatsapp_number || undefined,
    ntfy_topic: v.ntfy_topic || undefined,
    quiet_hours:
      v.quiet_start && v.quiet_end
        ? { start: v.quiet_start, end: v.quiet_end }
        : undefined,
  };

  const { error } = await supabase
    .from("profiles")
    .update({
      telegram_chat_id: v.telegram_chat_id || null,
      notification_prefs: JSON.parse(JSON.stringify(prefs)) as Json,
    })
    .eq("id", userId);
  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { ok: true };
}

/** "Send test reminder" — exercises the real channel path end to end. */
export async function sendTestNotification(channel: string) {
  const { userId } = await ownedClient();
  const admin = createAdminClient();

  const result = await sendNotification(
    channel,
    userId,
    {
      title: "Aurelius test 🔔",
      body: "If you can read this, the channel works.",
      url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
    },
    admin
  );

  await admin.from("notification_log").insert({
    user_id: userId,
    channel,
    status: result.status,
    error: result.error ?? null,
  });

  revalidatePath("/settings");
  return result;
}

const reminderSchema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().max(1000).optional(),
  channel: z.enum(["telegram", "webpush", "ntfy", "whatsapp", "email"]),
  schedule_cron: z.string().min(1).max(100),
});

export async function createReminder(formData: FormData) {
  const parsed = reminderSchema.safeParse(
    Object.fromEntries([...formData.entries()].filter(([, v]) => v !== ""))
  );
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { supabase, userId } = await ownedClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .single();
  const timezone = profile?.timezone ?? "Asia/Kolkata";

  if (!isValidCron(v.schedule_cron, timezone)) {
    return { error: `Invalid cron expression: ${v.schedule_cron}` };
  }

  const { error } = await supabase.from("reminders").insert({
    user_id: userId,
    title: v.title,
    body: v.body ?? null,
    channel: v.channel,
    schedule_cron: v.schedule_cron,
    timezone,
    next_run_at: computeNextRunAt(v.schedule_cron, timezone).toISOString(),
  });
  if (error) return { error: error.message };

  revalidatePath("/settings");
  revalidatePath("/");
  return { ok: true };
}

export async function setReminderActive(id: string, active: boolean) {
  const { supabase } = await ownedClient();
  // reactivating recomputes next_run_at so it never fires a backlog
  const { data: reminder } = await supabase
    .from("reminders")
    .select("schedule_cron, timezone")
    .eq("id", id)
    .single();
  const { error } = await supabase
    .from("reminders")
    .update({
      active,
      ...(active && reminder
        ? {
            next_run_at: computeNextRunAt(
              reminder.schedule_cron,
              reminder.timezone
            ).toISOString(),
          }
        : {}),
    })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteReminder(id: string) {
  const { supabase } = await ownedClient();
  const { error } = await supabase.from("reminders").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  revalidatePath("/");
  return { ok: true };
}

const subscriptionSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
});

export async function savePushSubscription(subscription: unknown) {
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success) return { error: "Malformed push subscription" };

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
    },
    { onConflict: "endpoint" }
  );
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function removePushSubscription(endpoint: string) {
  const { supabase } = await ownedClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}
