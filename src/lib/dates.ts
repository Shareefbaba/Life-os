import { formatInTimeZone } from "date-fns-tz";

export const DEFAULT_TIMEZONE = "Asia/Kolkata";

/**
 * All day-keyed logic (habits, wellbeing, streaks, "today") works on
 * YYYY-MM-DD strings computed in the USER'S timezone — never the server's.
 * Once a date string exists, arithmetic on it is timezone-free (we pin to
 * UTC noon so DST shifts can never move the calendar day).
 */

/** Today's date string in the given IANA timezone. */
export function todayInTz(tz: string = DEFAULT_TIMEZONE, now: Date = new Date()): string {
  return formatInTimeZone(now, tz, "yyyy-MM-dd");
}

/** Parse a YYYY-MM-DD string to a Date pinned at UTC noon. */
export function atUtcNoon(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function addDaysStr(date: string, days: number): string {
  const dt = atUtcNoon(date);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Whole days from a to b (positive when b is later). */
export function diffDays(a: string, b: string): number {
  return Math.round((atUtcNoon(b).getTime() - atUtcNoon(a).getTime()) / 86_400_000);
}

/** ISO day of week: 1 = Monday … 7 = Sunday. */
export function isoDow(date: string): number {
  const dow = atUtcNoon(date).getUTCDay();
  return dow === 0 ? 7 : dow;
}

/** Monday that starts the week containing `date`. */
export function weekStartStr(date: string): string {
  return addDaysStr(date, 1 - isoDow(date));
}

/** First day of the month containing `date`. */
export function monthStartStr(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** Quarter (1–4) and its date range for the given date. */
export function quarterOf(date: string): { quarter: number; start: string; end: string } {
  const year = Number(date.slice(0, 4));
  const quarter = Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1;
  const startMonth = (quarter - 1) * 3 + 1;
  const start = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const end = addDaysStr(
    quarter === 4 ? `${year + 1}-01-01` : `${year}-${String(startMonth + 3).padStart(2, "0")}-01`,
    -1
  );
  return { quarter, start, end };
}

/** Human-friendly label, e.g. "Sat, 12 Jul". */
export function formatDay(date: string): string {
  return formatInTimeZone(atUtcNoon(date), "UTC", "EEE, d MMM");
}

/** e.g. "12 July 2026" */
export function formatDayLong(date: string): string {
  return formatInTimeZone(atUtcNoon(date), "UTC", "d MMMM yyyy");
}

/** Inclusive list of date strings from start to end. */
export function dateRange(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDaysStr(d, 1)) out.push(d);
  return out;
}
