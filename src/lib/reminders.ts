import { parseExpression } from "cron-parser";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/**
 * Reminder scheduling: reminders store a cron expression + IANA timezone.
 * The dispatch endpoint owns ALL timezone-aware "who is due" logic so the
 * scheduler that pings it (pg_cron, cron-job.org, node-cron) stays dumb and
 * swappable. IST has no DST, but everything here is TZ-generic.
 */

export type QuietHours = { start: string; end: string }; // "HH:MM" local

/** Next fire time of `cron` in `timezone`, strictly after `from`. */
export function computeNextRunAt(
  cron: string,
  timezone: string,
  from: Date = new Date()
): Date {
  const interval = parseExpression(cron, { currentDate: from, tz: timezone });
  return interval.next().toDate();
}

export function isValidCron(cron: string, timezone = "Asia/Kolkata"): boolean {
  try {
    parseExpression(cron, { tz: timezone });
    return true;
  } catch {
    return false;
  }
}

/** Is the local time (HH:MM) inside the quiet window? Handles midnight wrap. */
function inQuietWindow(local: string, quiet: QuietHours): boolean {
  if (quiet.start === quiet.end) return false; // zero-length window
  if (quiet.start < quiet.end) {
    return local >= quiet.start && local < quiet.end;
  }
  // window crosses midnight, e.g. 22:30 → 07:30
  return local >= quiet.start || local < quiet.end;
}

/**
 * If `at` falls inside the user's quiet hours, defer to the end of the
 * window (possibly the next calendar day); otherwise return `at` unchanged.
 */
export function deferForQuietHours(
  at: Date,
  timezone: string,
  quiet: QuietHours | null | undefined
): Date {
  if (!quiet?.start || !quiet?.end) return at;

  const local = formatInTimeZone(at, timezone, "HH:mm");
  if (!inQuietWindow(local, quiet)) return at;

  const localDate = formatInTimeZone(at, timezone, "yyyy-MM-dd");
  let end = fromZonedTime(`${localDate}T${quiet.end}:00`, timezone);
  if (end <= at) {
    // end-of-window is tomorrow (we're past it today, in a midnight-wrapping window)
    const [y, m, d] = localDate.split("-").map(Number);
    const nextDay = new Date(Date.UTC(y, m - 1, d + 1, 12))
      .toISOString()
      .slice(0, 10);
    end = fromZonedTime(`${nextDay}T${quiet.end}:00`, timezone);
  }
  return end;
}

/** Parse quiet hours out of profiles.notification_prefs jsonb. */
export function quietHoursFromPrefs(prefs: unknown): QuietHours | null {
  if (typeof prefs !== "object" || prefs === null) return null;
  const qh = (prefs as Record<string, unknown>).quiet_hours;
  if (typeof qh !== "object" || qh === null) return null;
  const { start, end } = qh as Record<string, unknown>;
  if (typeof start !== "string" || typeof end !== "string") return null;
  if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return null;
  return { start, end };
}
