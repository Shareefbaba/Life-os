"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { todayInTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const entrySchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  body_md: z.string().min(1, "Write something first").max(50_000),
});

export async function saveJournalEntry(formData: FormData) {
  const parsed = entrySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  if (v.id) {
    const { error } = await supabase
      .from("journal_entries")
      .update({ body_md: v.body_md })
      .eq("id", v.id);
    if (error) return { error: error.message };
  } else {
    const { data: profile } = await supabase
      .from("profiles")
      .select("timezone")
      .eq("id", user.id)
      .single();
    const date = v.date || todayInTz(profile?.timezone ?? undefined);

    // link today's mood entry if one exists
    const { data: mood } = await supabase
      .from("wellbeing_logs")
      .select("id")
      .eq("user_id", user.id)
      .eq("date", date)
      .maybeSingle();

    const { error } = await supabase.from("journal_entries").insert({
      user_id: user.id,
      date,
      body_md: v.body_md,
      mood_ref: mood?.id ?? null,
    });
    if (error) return { error: error.message };
  }

  revalidatePath("/journal");
  return { ok: true };
}

export async function deleteJournalEntry(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("journal_entries").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/journal");
  return { ok: true };
}
