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

const itemSchema = z.object({
  title: z.string().min(1).max(300),
  type: z.enum(["book", "course", "article", "podcast", "video"]).default("book"),
  status: z.enum(["backlog", "in_progress", "done", "abandoned"]).default("backlog"),
  goal_id: z.string().uuid().optional().or(z.literal("")),
  notes: z.string().max(5000).optional(),
});

export async function createLearningItem(formData: FormData) {
  const parsed = itemSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase.from("learning_items").insert({
    user_id: userId,
    title: v.title,
    type: v.type,
    status: v.status,
    progress: v.status === "done" ? 100 : 0,
    goal_id: v.goal_id || null,
    notes: v.notes || null,
  });
  if (error) return { error: error.message };
  revalidatePath("/learning");
  return { ok: true };
}

export async function updateLearningProgress(id: string, progress: number) {
  if (!Number.isFinite(progress) || progress < 0 || progress > 100) {
    return { error: "Progress must be 0–100" };
  }
  const { supabase } = await ownedClient();
  const { error } = await supabase
    .from("learning_items")
    .update({
      progress: Math.round(progress),
      status: progress >= 100 ? "done" : progress > 0 ? "in_progress" : "backlog",
    })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/learning");
  return { ok: true };
}

export async function addTakeaway(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const takeaway = String(formData.get("takeaway") ?? "").trim();
  if (!id || !takeaway) return { error: "Takeaway required" };
  if (takeaway.length > 500) return { error: "Keep takeaways under 500 chars" };

  const { supabase } = await ownedClient();
  const { data: item } = await supabase
    .from("learning_items")
    .select("takeaways")
    .eq("id", id)
    .single();
  if (!item) return { error: "Item not found" };

  const { error } = await supabase
    .from("learning_items")
    .update({ takeaways: [...item.takeaways, takeaway] })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/learning");
  return { ok: true };
}

export async function deleteLearningItem(id: string) {
  const { supabase } = await ownedClient();
  const { error } = await supabase.from("learning_items").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/learning");
  return { ok: true };
}
