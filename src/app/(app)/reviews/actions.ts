"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";

const reviewSchema = z.object({
  level: z.enum(["daily", "weekly", "monthly", "quarterly", "annual"]),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // capture
  wins: z.string().max(2000).optional(),
  drains: z.string().max(2000).optional(),
  stats: z.string().optional(), // JSON snapshot of the pre-filled stats
  // review
  rating: z.coerce.number().int().min(1).max(5).optional(),
  insight: z.string().max(2000).optional(),
  // plan
  top_priority: z.string().max(500).optional(),
  adjustments: z.string().max(2000).optional(),
});

/** Upsert the review for (level, period_start) — same shape at every level. */
export async function saveReview(formData: FormData) {
  const parsed = reviewSchema.safeParse(
    Object.fromEntries([...formData.entries()].filter(([, v]) => v !== ""))
  );
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  let stats: Json = {};
  try {
    stats = v.stats ? (JSON.parse(v.stats) as Json) : {};
  } catch {
    stats = {};
  }

  const row = {
    user_id: user.id,
    level: v.level,
    period_start: v.period_start,
    period_end: v.period_end,
    capture: { wins: v.wins ?? "", drains: v.drains ?? "", stats } as Json,
    review: { rating: v.rating ?? null, insight: v.insight ?? "" } as Json,
    plan: { top_priority: v.top_priority ?? "", adjustments: v.adjustments ?? "" } as Json,
  };

  const { error } = await supabase
    .from("reviews")
    .upsert(row, { onConflict: "user_id,level,period_start" });
  if (error) return { error: error.message };

  revalidatePath("/reviews");
  return { ok: true };
}
