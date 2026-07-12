import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database, Tables } from "@/lib/database.types";

export type NotificationPayload = {
  title: string;
  body?: string;
  url?: string;
};

export type SendResult = {
  status: "sent" | "failed";
  error?: string;
};

export type ChannelContext = {
  /** Service-role client — channels run only in cron/server code paths. */
  admin: SupabaseClient<Database>;
  profile: Tables<"profiles">;
  userId: string;
};

export type Channel = {
  name: string;
  /** Configured = required env vars present. Unconfigured channels fail fast. */
  isConfigured: () => boolean;
  send: (ctx: ChannelContext, payload: NotificationPayload) => Promise<SendResult>;
};
