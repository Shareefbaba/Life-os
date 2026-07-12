import webpush from "web-push";

import type { Channel } from "./types";

/**
 * Web Push channel. Sends to every subscription the user has registered
 * (multiple browsers/devices); dead subscriptions (404/410) are pruned.
 * Keys: `npx web-push generate-vapid-keys`.
 */
export const webpushChannel: Channel = {
  name: "webpush",
  isConfigured: () =>
    Boolean(
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
        process.env.VAPID_PRIVATE_KEY &&
        process.env.VAPID_SUBJECT
    ),

  async send(ctx, payload) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT!,
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
      process.env.VAPID_PRIVATE_KEY!
    );

    const { data: subs, error } = await ctx.admin
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", ctx.userId);
    if (error) return { status: "failed", error: error.message };
    if (!subs || subs.length === 0) {
      return { status: "failed", error: "No push subscriptions registered" };
    }

    const body = JSON.stringify({
      title: payload.title,
      body: payload.body ?? "",
      url: payload.url ?? "/",
    });

    let sent = 0;
    const errors: string[] = [];
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          body
        );
        sent += 1;
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          // subscription expired — clean it up
          await ctx.admin.from("push_subscriptions").delete().eq("id", sub.id);
        }
        errors.push(`${statusCode ?? "?"}`);
      }
    }

    return sent > 0
      ? { status: "sent" }
      : { status: "failed", error: `All pushes failed (${errors.join(", ")})` };
  },
};
