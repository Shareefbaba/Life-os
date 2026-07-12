import type { Channel } from "./types";

/**
 * Telegram Bot channel (the primary channel).
 *
 * Setup: create a bot with @BotFather → put the token in TELEGRAM_BOT_TOKEN.
 * Each user messages the bot once, then saves their chat_id in Settings
 * (the settings page shows a helper that reads it from getUpdates).
 */
export const telegram: Channel = {
  name: "telegram",
  isConfigured: () => Boolean(process.env.TELEGRAM_BOT_TOKEN),

  async send(ctx, payload) {
    const chatId = ctx.profile.telegram_chat_id;
    if (!chatId) {
      return { status: "failed", error: "No telegram_chat_id on profile" };
    }

    const text = [
      `*${payload.title.replace(/([_*[\]()~`>#+\-=|{}.!])/g, "\\$1")}*`,
      payload.body?.replace(/([_*[\]()~`>#+\-=|{}.!])/g, "\\$1"),
      payload.url,
    ]
      .filter(Boolean)
      .join("\n");

    const res = await fetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: "MarkdownV2" }),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      return { status: "failed", error: `Telegram ${res.status}: ${detail.slice(0, 300)}` };
    }
    return { status: "sent" };
  },
};
