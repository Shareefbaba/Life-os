import "server-only";

import { fromZonedTime } from "date-fns-tz";
import type { SupabaseClient } from "@supabase/supabase-js";

import { addDaysStr, todayInTz } from "@/lib/dates";
import type { Database } from "@/lib/database.types";

/**
 * Read-only Google Calendar integration. A dedicated OAuth flow
 * (/api/google-calendar/connect → /callback) stores an offline refresh
 * token; here we mint short-lived access tokens and list today's events.
 * Reuses the same Google OAuth app as Supabase Auth
 * (SUPABASE_AUTH_GOOGLE_CLIENT_ID / _SECRET).
 */

export function googleOAuthConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_AUTH_GOOGLE_CLIENT_ID &&
      process.env.SUPABASE_AUTH_GOOGLE_SECRET
  );
}

async function getAccessToken(refreshToken: string): Promise<string | null> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.SUPABASE_AUTH_GOOGLE_CLIENT_ID!,
      client_secret: process.env.SUPABASE_AUTH_GOOGLE_SECRET!,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  return data.access_token ?? null;
}

export type CalendarEvent = {
  id: string;
  summary: string;
  start: string; // ISO or date
  end: string;
  allDay: boolean;
  link?: string;
};

/** Today's events (user's primary calendar, in their profile timezone). */
export async function listTodayEvents(
  supabase: SupabaseClient<Database>,
  timezone: string
): Promise<CalendarEvent[] | null> {
  if (!googleOAuthConfigured()) return null;

  const { data: tokenRow } = await supabase
    .from("google_tokens")
    .select("refresh_token")
    .maybeSingle();
  if (!tokenRow) return null;

  const accessToken = await getAccessToken(tokenRow.refresh_token);
  if (!accessToken) return null;

  const today = todayInTz(timezone);
  const timeMin = fromZonedTime(`${today}T00:00:00`, timezone).toISOString();
  const timeMax = fromZonedTime(`${addDaysStr(today, 1)}T00:00:00`, timezone).toISOString();

  const url = new URL("https://www.googleapis.com/calendar/v3/calendars/primary/events");
  url.searchParams.set("timeMin", timeMin);
  url.searchParams.set("timeMax", timeMax);
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("orderBy", "startTime");
  url.searchParams.set("maxResults", "10");

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      summary?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };

  return (data.items ?? []).map((item) => ({
    id: item.id,
    summary: item.summary ?? "(untitled)",
    start: item.start?.dateTime ?? item.start?.date ?? "",
    end: item.end?.dateTime ?? item.end?.date ?? "",
    allDay: Boolean(item.start?.date),
    link: item.htmlLink,
  }));
}
