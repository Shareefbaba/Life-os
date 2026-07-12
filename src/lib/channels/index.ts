import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { email } from "./email";
import { ntfy } from "./ntfy";
import { telegram } from "./telegram";
import type { Channel, NotificationPayload, SendResult } from "./types";
import { webpushChannel } from "./webpush";
import { whatsapp } from "./whatsapp";

/**
 * Pluggable notification channels. Default enabled: telegram + webpush;
 * ntfy / whatsapp / email activate automatically once their env vars exist.
 */
const CHANNELS: Record<string, Channel> = {
  telegram,
  webpush: webpushChannel,
  ntfy,
  whatsapp,
  email,
};

export function configuredChannels(): string[] {
  return Object.values(CHANNELS)
    .filter((c) => c.isConfigured())
    .map((c) => c.name);
}

/** Core interface: send(channel, userId, {title, body, url}) → {status}. */
export async function sendNotification(
  channelName: string,
  userId: string,
  payload: NotificationPayload,
  admin: SupabaseClient<Database>
): Promise<SendResult> {
  const channel = CHANNELS[channelName];
  if (!channel) return { status: "failed", error: `Unknown channel: ${channelName}` };
  if (!channel.isConfigured()) {
    return { status: "failed", error: `Channel not configured: ${channelName}` };
  }

  const { data: profile, error } = await admin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  if (error || !profile) {
    return { status: "failed", error: "Profile not found" };
  }

  try {
    return await channel.send({ admin, profile, userId }, payload);
  } catch (err) {
    return { status: "failed", error: err instanceof Error ? err.message : String(err) };
  }
}
