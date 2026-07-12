import type { Channel } from "./types";

/**
 * WhatsApp Cloud API channel — UTILITY TEMPLATES ONLY.
 *
 * IMPORTANT (keep this comment): free-form business-initiated messages are
 * NOT allowed outside the 24-hour customer-service window; every
 * business-initiated message here must use a pre-approved UTILITY template.
 * Each utility template delivered to an India number costs ~₹0.115 + GST —
 * keep WhatsApp for the few reminders that really matter.
 *
 * The template must be approved with two body variables:
 *   {{1}} = title, {{2}} = body
 * Recipient number comes from notification_prefs.whatsapp_number (E.164).
 */
export const whatsapp: Channel = {
  name: "whatsapp",
  isConfigured: () =>
    Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN &&
        process.env.WHATSAPP_PHONE_NUMBER_ID &&
        process.env.WHATSAPP_TEMPLATE_NAME
    ),

  async send(ctx, payload) {
    const prefs = (ctx.profile.notification_prefs ?? {}) as Record<string, unknown>;
    const to = typeof prefs.whatsapp_number === "string" ? prefs.whatsapp_number : null;
    if (!to) {
      return { status: "failed", error: "No whatsapp_number in notification_prefs" };
    }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: process.env.WHATSAPP_TEMPLATE_NAME,
            language: { code: "en" },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: payload.title },
                  { type: "text", text: payload.body ?? "—" },
                ],
              },
            ],
          },
        }),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      return { status: "failed", error: `WhatsApp ${res.status}: ${detail.slice(0, 300)}` };
    }
    return { status: "sent" };
  },
};
