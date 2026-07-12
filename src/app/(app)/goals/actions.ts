"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

async function ownedClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return { supabase, userId: user.id };
}

function revalidateGoalViews() {
  revalidatePath("/goals");
  revalidatePath("/tasks");
  revalidatePath("/");
}

const goalSchema = z.object({
  title: z.string().min(1).max(300),
  level: z.enum(["year", "quarter", "month", "week"]),
  objective: z.string().max(1000).optional(),
  domain: z
    .enum(["health", "work", "learning", "money", "mind", "relationships"])
    .optional()
    .or(z.literal("")),
  target_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  parent_goal_id: z.string().uuid().optional().or(z.literal("")),
  identity_id: z.string().uuid().optional().or(z.literal("")),
});

export async function createGoal(formData: FormData) {
  const parsed = goalSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase.from("goals").insert({
    user_id: userId,
    title: v.title,
    level: v.level,
    objective: v.objective || null,
    domain: v.domain || null,
    target_date: v.target_date || null,
    parent_goal_id: v.parent_goal_id || null,
    identity_id: v.identity_id || null,
  });
  if (error) return { error: error.message };
  revalidateGoalViews();
  return { ok: true };
}

export async function setGoalStatus(goalId: string, status: string) {
  if (!["active", "completed", "paused", "dropped"].includes(status)) {
    return { error: "Invalid status" };
  }
  const { supabase } = await ownedClient();
  const { error } = await supabase.from("goals").update({ status }).eq("id", goalId);
  if (error) return { error: error.message };
  revalidateGoalViews();
  return { ok: true };
}

export async function deleteGoal(goalId: string) {
  const { supabase } = await ownedClient();
  const { error } = await supabase.from("goals").delete().eq("id", goalId);
  if (error) return { error: error.message };
  revalidateGoalViews();
  return { ok: true };
}

export async function createIdentity(formData: FormData) {
  const statement = String(formData.get("statement") ?? "").trim();
  if (!statement) return { error: "Statement required" };
  const status = String(formData.get("status") ?? "aspirational");

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase
    .from("identities")
    .insert({ user_id: userId, statement, status });
  if (error) return { error: error.message };
  revalidateGoalViews();
  return { ok: true };
}

const krSchema = z.object({
  goal_id: z.string().uuid(),
  description: z.string().min(1).max(300),
  metric: z.string().max(100).optional(),
  target: z.coerce.number().positive(),
});

export async function createKeyResult(formData: FormData) {
  const parsed = krSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase.from("key_results").insert({
    user_id: userId,
    goal_id: v.goal_id,
    description: v.description,
    metric: v.metric || null,
    target: v.target,
  });
  if (error) return { error: error.message };
  revalidateGoalViews();
  return { ok: true };
}

/** Updating `current` fires the DB roll-up trigger up the cascade. */
export async function updateKeyResultCurrent(krId: string, current: number) {
  if (!Number.isFinite(current) || current < 0) return { error: "Invalid value" };
  const { supabase } = await ownedClient();
  const { error } = await supabase
    .from("key_results")
    .update({ current })
    .eq("id", krId);
  if (error) return { error: error.message };
  revalidateGoalViews();
  return { ok: true };
}
