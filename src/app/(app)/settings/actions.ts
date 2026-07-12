"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { DEFAULT_LIFE_SCORE_WEIGHTS } from "@/lib/life-score";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";

const profileSchema = z.object({
  display_name: z.string().max(100).optional(),
  timezone: z.string().min(1).max(64),
});

export async function updateProfile(formData: FormData) {
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  // Validate the timezone against the runtime's IANA database.
  try {
    new Intl.DateTimeFormat("en", { timeZone: parsed.data.timezone });
  } catch {
    return { error: `Unknown timezone: ${parsed.data.timezone}` };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.display_name || null,
      timezone: parsed.data.timezone,
    })
    .eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

const weightsSchema = z.object({
  habits: z.coerce.number().min(0).max(1),
  tasks: z.coerce.number().min(0).max(1),
  mood: z.coerce.number().min(0).max(1),
  energy: z.coerce.number().min(0).max(1),
  sleep: z.coerce.number().min(0).max(1),
  budget: z.coerce.number().min(0).max(1),
});

export async function updateLifeScoreWeights(formData: FormData) {
  const parsed = weightsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const total = Object.values(parsed.data).reduce((a, b) => a + b, 0);
  if (total <= 0) return { error: "At least one weight must be positive" };

  // store normalized so the stored jsonb always sums to 1
  const normalized = Object.fromEntries(
    Object.entries(parsed.data).map(([k, v]) => [k, Math.round((v / total) * 100) / 100])
  );

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("profiles")
    .update({ life_score_weights: normalized as Json })
    .eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function resetLifeScoreWeights() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { error } = await supabase
    .from("profiles")
    .update({ life_score_weights: DEFAULT_LIFE_SCORE_WEIGHTS as unknown as Json })
    .eq("id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/", "layout");
  return { ok: true };
}
