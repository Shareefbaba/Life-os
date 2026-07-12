import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

/** Exchanges the consent code and stores the offline refresh token. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("gcal_oauth_state")?.value;
  cookieStore.delete("gcal_oauth_state");

  const back = (params: string) =>
    NextResponse.redirect(new URL(`/settings${params}`, request.url));

  if (!code || !state || !expectedState || state !== expectedState) {
    return back("?error=gcal_state_mismatch");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.SUPABASE_AUTH_GOOGLE_CLIENT_ID!,
      client_secret: process.env.SUPABASE_AUTH_GOOGLE_SECRET!,
      code,
      grant_type: "authorization_code",
      redirect_uri: `${origin}/api/google-calendar/callback`,
    }),
  });
  if (!res.ok) return back("?error=gcal_token_exchange_failed");

  const tokens = (await res.json()) as { refresh_token?: string };
  if (!tokens.refresh_token) return back("?error=gcal_no_refresh_token");

  const { error } = await supabase
    .from("google_tokens")
    .upsert({ user_id: user.id, refresh_token: tokens.refresh_token });
  if (error) return back("?error=gcal_store_failed");

  return back("?connected=google_calendar");
}
