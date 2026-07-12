import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { pairwiseCorrelations } from "@/lib/correlations";
import { buildDailySeries } from "@/lib/insights-data";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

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
 * Nightly correlation recompute for every user (multi-user ready). The
 * insights page reads the latest cached row and can also compute live, so a
 * missed night degrades gracefully.
 */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, timezone")
    .limit(500);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const summary = { users: profiles?.length ?? 0, computed: 0, failed: 0 };
  for (const profile of profiles ?? []) {
    try {
      const series = await buildDailySeries(admin, profile.id, profile.timezone);
      const correlations = pairwiseCorrelations(series);

      await admin.from("insights").insert({
        user_id: profile.id,
        kind: "correlations",
        payload: { correlations, window_days: 120 } as unknown as Json,
      });
      // keep only the newest few rows per user
      const { data: old } = await admin
        .from("insights")
        .select("id")
        .eq("user_id", profile.id)
        .eq("kind", "correlations")
        .order("computed_at", { ascending: false })
        .range(5, 100);
      if (old && old.length > 0) {
        await admin.from("insights").delete().in("id", old.map((r) => r.id));
      }
      summary.computed += 1;
    } catch {
      summary.failed += 1;
    }
  }

  return NextResponse.json(summary);
}
