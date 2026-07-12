"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { addDaysStr, todayInTz } from "@/lib/dates";
import { parseQuickCapture } from "@/lib/quick-capture";
import { createClient } from "@/lib/supabase/server";
import type { Json, Tables } from "@/lib/database.types";

async function ownedClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return { supabase, userId: user.id };
}

function revalidateTaskViews() {
  revalidatePath("/");
  revalidatePath("/tasks");
  revalidatePath("/goals");
}

/** Quick capture: "gym tomorrow 7am #health !high ~45m" */
export async function quickCaptureTask(formData: FormData) {
  const input = String(formData.get("input") ?? "").trim();
  if (!input) return { error: "Empty input" };

  const { supabase, userId } = await ownedClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .single();

  const parsed = parseQuickCapture(input, todayInTz(profile?.timezone ?? undefined));
  if (!parsed.title) return { error: "Could not find a task title" };

  const { error } = await supabase.from("tasks").insert({
    user_id: userId,
    title: parsed.title,
    due_date: parsed.dueDate ?? null,
    notes: parsed.dueTime ? `Due at ${parsed.dueTime}` : null,
    tags: parsed.tags,
    priority: parsed.priority ?? "medium",
    est_minutes: parsed.estMinutes ?? null,
    status: "todo",
  });
  if (error) return { error: error.message };

  revalidateTaskViews();
  return { ok: true, parsed };
}

const taskSchema = z.object({
  title: z.string().min(1).max(500),
  notes: z.string().max(5000).optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  tags: z.string().optional(),
  energy_label: z.enum(["charges", "neutral", "drains"]).optional().or(z.literal("")),
  est_minutes: z.coerce.number().int().positive().optional(),
  goal_id: z.string().uuid().optional().or(z.literal("")),
  recurrence: z.enum(["", "daily", "weekly", "monthly"]).optional(),
});

export async function createTask(formData: FormData) {
  const parsed = taskSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { supabase, userId } = await ownedClient();
  const { error } = await supabase.from("tasks").insert({
    user_id: userId,
    title: v.title,
    notes: v.notes || null,
    due_date: v.due_date || null,
    priority: v.priority,
    tags: v.tags ? v.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
    energy_label: v.energy_label || null,
    est_minutes: v.est_minutes ?? null,
    goal_id: v.goal_id || null,
    recurrence: v.recurrence ? ({ freq: v.recurrence } as Json) : null,
  });
  if (error) return { error: error.message };
  revalidateTaskViews();
  return { ok: true };
}

/**
 * Toggle done/todo. Completing a recurring task materializes the next
 * instance; the DB trigger rolls progress up the goal cascade.
 */
export async function toggleTaskDone(taskId: string, done: boolean) {
  const { supabase, userId } = await ownedClient();

  const { data: task, error: fetchError } = await supabase
    .from("tasks")
    .select("*")
    .eq("id", taskId)
    .single();
  if (fetchError || !task) return { error: fetchError?.message ?? "Not found" };

  const { error } = await supabase
    .from("tasks")
    .update({
      status: done ? "done" : "todo",
      completed_at: done ? new Date().toISOString() : null,
    })
    .eq("id", taskId);
  if (error) return { error: error.message };

  if (done && task.recurrence && typeof task.recurrence === "object") {
    const freq = (task.recurrence as { freq?: string }).freq;
    const base = task.due_date ?? todayInTz();
    const nextDue =
      freq === "daily"
        ? addDaysStr(base, 1)
        : freq === "weekly"
          ? addDaysStr(base, 7)
          : freq === "monthly"
            ? addDaysStr(base, 30)
            : null;
    if (nextDue) {
      await supabase.from("tasks").insert({
        user_id: userId,
        title: task.title,
        notes: task.notes,
        due_date: nextDue,
        priority: task.priority,
        tags: task.tags,
        energy_label: task.energy_label,
        est_minutes: task.est_minutes,
        goal_id: task.goal_id,
        recurrence: task.recurrence,
        status: "todo",
      });
    }
  }

  revalidateTaskViews();
  return { ok: true };
}

export async function setTaskStatus(taskId: string, status: Tables<"tasks">["status"]) {
  if (!["backlog", "todo", "doing", "done"].includes(status)) {
    return { error: "Invalid status" };
  }
  const { supabase } = await ownedClient();
  const { error } = await supabase
    .from("tasks")
    .update({
      status,
      completed_at: status === "done" ? new Date().toISOString() : null,
    })
    .eq("id", taskId);
  if (error) return { error: error.message };
  revalidateTaskViews();
  return { ok: true };
}

export async function deleteTask(taskId: string) {
  const { supabase } = await ownedClient();
  const { error } = await supabase.from("tasks").delete().eq("id", taskId);
  if (error) return { error: error.message };
  revalidateTaskViews();
  return { ok: true };
}
