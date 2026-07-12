"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { todayInTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const entrySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mood: z.coerce.number().int().min(1).max(9).optional(),
  energy: z.coerce.number().int().min(1).max(9).optional(),
  sleep_hours: z.coerce.number().min(0).max(24).optional(),
  sleep_quality: z.coerce.number().int().min(1).max(5).optional(),
  note: z.string().max(2000).optional(),
  tags: z.string().optional(),
});

/** Upsert today's (or the given day's) wellbeing entry — one row per day. */
export async function saveWellbeing(formData: FormData) {
  const raw = Object.fromEntries(
    [...formData.entries()].filter(([, v]) => v !== "")
  );
  const parsed = entrySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .single();
  const date = v.date ?? todayInTz(profile?.timezone ?? undefined);

  const { data: existing } = await supabase
    .from("wellbeing_logs")
    .select("id, tags")
    .eq("user_id", user.id)
    .eq("date", date)
    .maybeSingle();

  const patch = {
    ...(v.mood !== undefined && { mood: v.mood }),
    ...(v.energy !== undefined && { energy: v.energy }),
    ...(v.sleep_hours !== undefined && { sleep_hours: v.sleep_hours }),
    ...(v.sleep_quality !== undefined && { sleep_quality: v.sleep_quality }),
    ...(v.note !== undefined && { note: v.note }),
    ...(v.tags !== undefined && {
      tags: v.tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean),
    }),
  };

  const { error } = existing
    ? await supabase.from("wellbeing_logs").update(patch).eq("id", existing.id)
    : await supabase
        .from("wellbeing_logs")
        .insert({ user_id: user.id, date, ...patch });
  if (error) return { error: error.message };

  revalidatePath("/wellbeing");
  revalidatePath("/");
  return { ok: true };
}
