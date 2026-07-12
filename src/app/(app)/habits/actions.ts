"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { todayInTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

async function ownedClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return { supabase, userId: user.id };
}

function revalidateHabitViews() {
  revalidatePath("/habits");
  revalidatePath("/");
}

const habitSchema = z.object({
  name: z.string().min(1).max(200),
  cadence: z.enum(["daily", "weekly"]).default("daily"),
  target_count: z.coerce.number().int().min(1).max(50).default(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().or(z.literal("")),
  goal_id: z.string().uuid().optional().or(z.literal("")),
  identity_id: z.string().uuid().optional().or(z.literal("")),
});

export async function createHabit(formData: FormData) {
  const parsed = habitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase.from("habits").insert({
    user_id: userId,
    name: v.name,
    cadence: v.cadence,
    target_count: v.target_count,
    color: v.color || null,
    goal_id: v.goal_id || null,
    identity_id: v.identity_id || null,
  });
  if (error) return { error: error.message };
  revalidateHabitViews();
  return { ok: true };
}

/**
 * Tap-to-complete for "today" in the user's profile timezone.
 * Increments up to target_count, then a further tap clears the day.
 */
export async function tapHabit(habitId: string) {
  const { supabase, userId } = await ownedClient();

  const [{ data: profile }, { data: habit }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", userId).single(),
    supabase.from("habits").select("target_count").eq("id", habitId).single(),
  ]);
  if (!habit) return { error: "Habit not found" };

  const today = todayInTz(profile?.timezone ?? undefined);
  const { data: log } = await supabase
    .from("habit_logs")
    .select("id, count")
    .eq("habit_id", habitId)
    .eq("date", today)
    .maybeSingle();

  let error: { message: string } | null;
  if (!log) {
    ({ error } = await supabase.from("habit_logs").insert({
      user_id: userId,
      habit_id: habitId,
      date: today,
    }));
  } else if (log.count < habit.target_count) {
    ({ error } = await supabase
      .from("habit_logs")
      .update({ count: log.count + 1 })
      .eq("id", log.id));
  } else {
    ({ error } = await supabase.from("habit_logs").delete().eq("id", log.id));
  }
  if (error) return { error: error.message };

  revalidateHabitViews();
  return { ok: true };
}

export async function setHabitArchived(habitId: string, archived: boolean) {
  const { supabase } = await ownedClient();
  const { error } = await supabase
    .from("habits")
    .update({ archived })
    .eq("id", habitId);
  if (error) return { error: error.message };
  revalidateHabitViews();
  return { ok: true };
}
