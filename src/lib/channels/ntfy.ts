import type { Channel } from "./types";

/**
 * ntfy.sh channel (feature-flagged: configured only when NTFY_TOPIC is set).
 * The topic can be overridden per user via notification_prefs.ntfy_topic —
 * topics are effectively public namespaces, so use a long random string.
 */
export const ntfy: Channel = {
  name: "ntfy",
  isConfigured: () => Boolean(process.env.NTFY_TOPIC),

  async send(ctx, payload) {
    const prefs = (ctx.profile.notification_prefs ?? {}) as Record<string, unknown>;
    const topic =
      typeof prefs.ntfy_topic === "string" && prefs.ntfy_topic
        ? prefs.ntfy_topic
        : process.env.NTFY_TOPIC!;

    const res = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        Title: payload.title,
        ...(payload.url ? { Click: payload.url } : {}),
      },
      body: payload.body ?? payload.title,
    });
    if (!res.ok) {
      return { status: "failed", error: `ntfy ${res.status}` };
    }
    return { status: "sent" };
  },
};
