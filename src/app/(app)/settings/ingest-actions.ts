"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { generateIngestKey } from "@/lib/ingest";
import { createClient } from "@/lib/supabase/server";

/**
 * Creates a device API key for /api/ingest/tasker and returns the plaintext
 * ONCE — only the sha256 hash is stored.
 */
export async function createDeviceKey(formData: FormData) {
  const label = z.string().min(1).max(100).safeParse(formData.get("label"));
  if (!label.success) return { error: "Label required" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { plaintext, hash } = generateIngestKey();
  const { error } = await supabase.from("device_ingest_keys").insert({
    user_id: user.id,
    key_hash: hash,
    label: label.data,
  });
  if (error) return { error: error.message };

  revalidatePath("/settings");
  return { ok: true, plaintext };
}

/** Rotation = delete the old key, create a new one with the same label. */
export async function deleteDeviceKey(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("device_ingest_keys").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}
