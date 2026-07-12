import { NextResponse } from "next/server";
import { z } from "zod";

import { todayInTz } from "@/lib/dates";
import { hashIngestKey } from "@/lib/ingest";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Device ingest for Tasker (and anything else that can POST JSON).
 *
 * Auth: X-API-Key header, checked against sha256 hashes in device_ingest_keys.
 * Body: one metric or an array of metrics (max 100 per request):
 *   { "key": "steps", "value": 9500 }                          // date = today
 *   [{ "key": "steps", "value": 9500, "date": "2026-07-12" },
 *    { "key": "screen_time_min", "value": 184 }]
 * Upserts into metrics_daily on (user_id, date, key) — last write wins, so
 * Tasker can safely re-send cumulative values all day.
 *
 * See README.md → "Tasker ingest" for a ready-to-paste HTTP Request config.
 */

const metricSchema = z.object({
  key: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9_.-]+$/i, "key must be alphanumeric/_/./-"),
  value: z.coerce.number().finite(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
const bodySchema = z.union([metricSchema, z.array(metricSchema).min(1).max(100)]);

// Simple per-key rate limit (per server instance): 60 requests/minute.
const RATE_LIMIT = 60;
const buckets = new Map<string, { count: number; resetAt: number }>();
function rateLimited(keyHash: string): boolean {
  const now = Date.now();
  const bucket = buckets.get(keyHash);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(keyHash, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT;
}

export async function POST(request: Request) {
  const apiKey = request.headers.get("x-api-key");
  if (!apiKey) {
    return NextResponse.json({ error: "Missing X-API-Key" }, { status: 401 });
  }
  const keyHash = hashIngestKey(apiKey);

  if (rateLimited(keyHash)) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const admin = createAdminClient();
  const { data: deviceKey } = await admin
    .from("device_ingest_keys")
    .select("id, user_id")
    .eq("key_hash", keyHash)
    .maybeSingle();
  if (!deviceKey) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  let parsedBody: z.infer<typeof bodySchema>;
  try {
    parsedBody = bodySchema.parse(await request.json());
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof z.ZodError ? err.issues[0].message : "Invalid JSON" },
      { status: 400 }
    );
  }
  const metrics = Array.isArray(parsedBody) ? parsedBody : [parsedBody];

  const { data: profile } = await admin
    .from("profiles")
    .select("timezone")
    .eq("id", deviceKey.user_id)
    .single();
  const today = todayInTz(profile?.timezone ?? undefined);

  // de-dupe within the batch (last value wins) to keep the upsert valid
  const byDateKey = new Map<string, { date: string; key: string; value: number }>();
  for (const m of metrics) {
    const date = m.date ?? today;
    byDateKey.set(`${date}|${m.key}`, { date, key: m.key, value: m.value });
  }

  const { error } = await admin.from("metrics_daily").upsert(
    [...byDateKey.values()].map((m) => ({
      user_id: deviceKey.user_id,
      date: m.date,
      key: m.key,
      value: m.value,
    })),
    { onConflict: "user_id,date,key" }
  );
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // best-effort; never delays the 200
  void admin
    .from("device_ingest_keys")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", deviceKey.id)
    .then(() => {});

  return NextResponse.json({ ok: true, upserted: byDateKey.size });
}
