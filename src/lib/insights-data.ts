import type { SupabaseClient } from "@supabase/supabase-js";

import type { DailySeries, SeriesMeta } from "@/lib/correlations";
import { addDaysStr, todayInTz } from "@/lib/dates";
import type { Database } from "@/lib/database.types";

/**
 * Assembles every numeric day-keyed series for one user. Works with either
 * the RLS'd user client (insights page) or the service-role client filtered
 * by user_id (nightly recompute) — pass the user id explicitly for both.
 */

export const SERIES_META: Map<string, SeriesMeta> = new Map(
  (
    [
      { key: "mood", label: "good mood" },
      { key: "energy", label: "energy" },
      { key: "sleep_hours", label: "sleep" },
      { key: "tasks_done", label: "completed tasks" },
      { key: "habit_pct", label: "habit completion" },
      { key: "spend", label: "spending" },
      { key: "steps", label: "steps" },
      { key: "screen_time_min", label: "screen time" },
    ] as SeriesMeta[]
  ).map((m) => [m.key, m])
);

export function labelFor(key: string): string {
  return SERIES_META.get(key)?.label ?? key.replaceAll("_", " ");
}

export async function buildDailySeries(
  client: SupabaseClient<Database>,
  userId: string,
  timezone: string,
  windowDays = 120
): Promise<Map<string, DailySeries>> {
  const today = todayInTz(timezone);
  const start = addDaysStr(today, -(windowDays - 1));

  const [wellbeing, tasks, habits, habitLogs, txns, metrics] = await Promise.all([
    client
      .from("wellbeing_logs")
      .select("date, mood, energy, sleep_hours")
      .eq("user_id", userId)
      .gte("date", start),
    client
      .from("tasks")
      .select("completed_at")
      .eq("user_id", userId)
      .eq("status", "done")
      .gte("completed_at", `${start}T00:00:00Z`),
    client
      .from("habits")
      .select("id, target_count, cadence")
      .eq("user_id", userId)
      .eq("archived", false),
    client
      .from("habit_logs")
      .select("habit_id, date, count")
      .eq("user_id", userId)
      .gte("date", start),
    client
      .from("transactions")
      .select("occurred_on, amount, direction")
      .eq("user_id", userId)
      .gte("occurred_on", start),
    client
      .from("metrics_daily")
      .select("date, key, value")
      .eq("user_id", userId)
      .gte("date", start),
  ]);

  const series = new Map<string, DailySeries>();
  const put = (key: string, date: string, value: number) => {
    let s = series.get(key);
    if (!s) {
      s = new Map();
      series.set(key, s);
    }
    s.set(date, value);
  };

  for (const row of wellbeing.data ?? []) {
    if (row.mood !== null) put("mood", row.date, row.mood);
    if (row.energy !== null) put("energy", row.date, row.energy);
    if (row.sleep_hours !== null) put("sleep_hours", row.date, Number(row.sleep_hours));
  }

  const tasksByDate = new Map<string, number>();
  for (const row of tasks.data ?? []) {
    const date = row.completed_at?.slice(0, 10);
    if (date) tasksByDate.set(date, (tasksByDate.get(date) ?? 0) + 1);
  }
  for (const [date, n] of tasksByDate) put("tasks_done", date, n);

  const dailyHabits = (habits.data ?? []).filter((h) => h.cadence === "daily");
  if (dailyHabits.length > 0) {
    const doneByDate = new Map<string, number>();
    for (const log of habitLogs.data ?? []) {
      const habit = dailyHabits.find((h) => h.id === log.habit_id);
      if (habit && log.count >= habit.target_count) {
        doneByDate.set(log.date, (doneByDate.get(log.date) ?? 0) + 1);
      }
    }
    for (const [date, done] of doneByDate) {
      put("habit_pct", date, Math.round((done / dailyHabits.length) * 100));
    }
  }

  const spendByDate = new Map<string, number>();
  for (const row of txns.data ?? []) {
    if (row.direction === "out") {
      spendByDate.set(
        row.occurred_on,
        (spendByDate.get(row.occurred_on) ?? 0) + Number(row.amount)
      );
    }
  }
  for (const [date, amount] of spendByDate) put("spend", date, Math.round(amount));

  for (const row of metrics.data ?? []) {
    put(row.key, row.date, Number(row.value));
  }

  return series;
}
