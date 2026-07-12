import { addDaysStr, weekStartStr } from "@/lib/dates";

/**
 * Streaks are computed in the user's timezone: callers pass `today` as the
 * user-TZ date string (see todayInTz) plus the habit's day-keyed logs.
 *
 * Daily cadence: a day counts when its log count >= targetCount. The current
 * streak is not broken by an empty "today" (the day isn't over yet).
 *
 * Weekly cadence: a week (Mon–Sun) counts when the summed count across the
 * week >= targetCount. The current week similarly doesn't break the streak
 * until it ends.
 */

export type HabitLogLike = { date: string; count: number };

export type Streak = { current: number; longest: number };

export function computeDailyStreak(
  logs: HabitLogLike[],
  today: string,
  targetCount = 1
): Streak {
  const met = new Set(
    logs.filter((l) => l.count >= targetCount).map((l) => l.date)
  );

  let current = 0;
  let cursor = met.has(today) ? today : addDaysStr(today, -1);
  while (met.has(cursor)) {
    current += 1;
    cursor = addDaysStr(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const date of [...met].sort()) {
    run = prev !== null && addDaysStr(prev, 1) === date ? run + 1 : 1;
    prev = date;
    if (run > longest) longest = run;
  }

  return { current, longest };
}

export function computeWeeklyStreak(
  logs: HabitLogLike[],
  today: string,
  targetCount = 1
): Streak {
  const perWeek = new Map<string, number>();
  for (const log of logs) {
    const wk = weekStartStr(log.date);
    perWeek.set(wk, (perWeek.get(wk) ?? 0) + log.count);
  }
  const met = new Set(
    [...perWeek.entries()].filter(([, n]) => n >= targetCount).map(([wk]) => wk)
  );

  const thisWeek = weekStartStr(today);
  let current = 0;
  let cursor = met.has(thisWeek) ? thisWeek : addDaysStr(thisWeek, -7);
  while (met.has(cursor)) {
    current += 1;
    cursor = addDaysStr(cursor, -7);
  }

  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const wk of [...met].sort()) {
    run = prev !== null && addDaysStr(prev, 7) === wk ? run + 1 : 1;
    prev = wk;
    if (run > longest) longest = run;
  }

  return { current, longest };
}

export function computeStreak(
  logs: HabitLogLike[],
  cadence: string,
  today: string,
  targetCount = 1
): Streak {
  return cadence === "weekly"
    ? computeWeeklyStreak(logs, today, targetCount)
    : computeDailyStreak(logs, today, targetCount);
}
