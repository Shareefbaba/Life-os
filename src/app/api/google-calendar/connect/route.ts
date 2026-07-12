import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { googleOAuthConfigured } from "@/lib/google-calendar";
import { getUser } from "@/lib/supabase/server";

/** Kicks off the calendar-scope OAuth consent (offline access). */
export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));
  if (!googleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL("/settings?error=google_oauth_not_configured", request.url)
    );
  }

  const state = randomBytes(16).toString("hex");
  const cookieStore = await cookies();
  cookieStore.set("gcal_oauth_state", state, {
    httpOnly: true,
    maxAge: 600,
    path: "/",
    sameSite: "lax",
  });

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.SUPABASE_AUTH_GOOGLE_CLIENT_ID!);
  url.searchParams.set("redirect_uri", `${origin}/api/google-calendar/callback`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "https://www.googleapis.com/auth/calendar.readonly");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent"); // forces a refresh_token every time
  url.searchParams.set("state", state);

  return NextResponse.redirect(url);
}
