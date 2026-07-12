import type { Channel } from "./types";

/** Email channel via Resend (feature-flagged on RESEND_API_KEY). */
export const email: Channel = {
  name: "email",
  isConfigured: () => Boolean(process.env.RESEND_API_KEY),

  async send(ctx, payload) {
    const { data, error } = await ctx.admin.auth.admin.getUserById(ctx.userId);
    if (error || !data.user?.email) {
      return { status: "failed", error: "Could not resolve user email" };
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM ?? "Aurelius <onboarding@resend.dev>",
        to: data.user.email,
        subject: payload.title,
        text: [payload.body ?? payload.title, payload.url].filter(Boolean).join("\n\n"),
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      return { status: "failed", error: `Resend ${res.status}: ${detail.slice(0, 300)}` };
    }
    return { status: "sent" };
  },
};
