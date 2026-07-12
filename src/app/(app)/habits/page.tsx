import { YearPixels } from "@/components/charts/year-pixels";
import { HabitCard, type HabitWithData } from "@/components/habits/habit-card";
import { HabitFormDialog } from "@/components/habits/habit-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addDaysStr, formatDay, todayInTz } from "@/lib/dates";
import { computeStreak } from "@/lib/streaks";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata = { title: "Habits" };

export default async function HabitsPage() {
  const supabase = await createClient();
  const user = await getUser();

  const [{ data: profile }, { data: habits }, { data: logs }, { data: goals }, { data: identities }] =
    await Promise.all([
      supabase.from("profiles").select("timezone").eq("id", user!.id).single(),
      supabase.from("habits").select("*").eq("archived", false).order("created_at"),
      supabase
        .from("habit_logs")
        .select("habit_id, date, count")
        .gte("date", addDaysStr(todayInTz(), -370)),
      supabase.from("goals").select("id, title").eq("status", "active"),
      supabase.from("identities").select("id, statement"),
    ]);

  const today = todayInTz(profile?.timezone ?? undefined);
  const yearAgo = addDaysStr(today, -364);
  const days90 = addDaysStr(today, -89);

  const withData: HabitWithData[] = (habits ?? []).map((habit) => {
    const habitLogs = (logs ?? []).filter((l) => l.habit_id === habit.id);
    return {
      ...habit,
      logs: habitLogs,
      todayCount: habitLogs.find((l) => l.date === today)?.count ?? 0,
      streak: computeStreak(habitLogs, habit.cadence, today, habit.target_count),
    };
  });

  // Year-in-pixels across ALL habits: intensity = share of daily habits done
  const dailyHabits = withData.filter((h) => h.cadence === "daily");
  const overview = new Map<string, number>();
  if (dailyHabits.length > 0) {
    const doneByDate = new Map<string, number>();
    for (const habit of dailyHabits) {
      for (const log of habit.logs) {
        if (log.count >= habit.target_count) {
          doneByDate.set(log.date, (doneByDate.get(log.date) ?? 0) + 1);
        }
      }
    }
    for (const [date, done] of doneByDate) {
      overview.set(date, done / dailyHabits.length);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Habits</h1>
        <HabitFormDialog goals={goals ?? []} identities={identities ?? []} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Year in pixels — all habits</CardTitle>
          <CardDescription>
            Each cell = share of daily habits completed that day
          </CardDescription>
        </CardHeader>
        <CardContent>
          <YearPixels
            start={yearAgo}
            end={today}
            values={overview}
            describe={(date, v) =>
              `${formatDay(date)}: ${
                v === undefined
                  ? "nothing logged"
                  : `${Math.round(v * dailyHabits.length)}/${dailyHabits.length} habits`
              }`
            }
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {withData.map((habit) => (
          <HabitCard key={habit.id} habit={habit} today={today} heatmapFrom={days90} />
        ))}
        {withData.length === 0 && (
          <Card className="lg:col-span-2">
            <CardContent className="text-muted-foreground py-8 text-center text-sm">
              No habits yet — create your first one. Don&apos;t break the chain.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
