import { ReviewForm, type ReviewDefaults } from "@/components/reviews/review-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { addDaysStr, formatDay, todayInTz, weekStartStr } from "@/lib/dates";
import { createClient, getUser } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export const metadata = { title: "Reviews" };

type PeriodStats = {
  task_execution_pct: number | null;
  habit_completion_pct: number | null;
  avg_mood: number | null;
  avg_energy: number | null;
  avg_sleep: number | null;
};

function pct(n: number, d: number): number | null {
  return d === 0 ? null : Math.round((n / d) * 100);
}

function avg(values: number[]): number | null {
  return values.length === 0
    ? null
    : Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
}

function parseDefaults(review: Tables<"reviews"> | undefined): ReviewDefaults {
  if (!review) return {};
  const capture = (review.capture ?? {}) as Record<string, unknown>;
  const rev = (review.review ?? {}) as Record<string, unknown>;
  const plan = (review.plan ?? {}) as Record<string, unknown>;
  return {
    wins: typeof capture.wins === "string" ? capture.wins : "",
    drains: typeof capture.drains === "string" ? capture.drains : "",
    rating: typeof rev.rating === "number" ? rev.rating : null,
    insight: typeof rev.insight === "string" ? rev.insight : "",
    top_priority: typeof plan.top_priority === "string" ? plan.top_priority : "",
    adjustments: typeof plan.adjustments === "string" ? plan.adjustments : "",
  };
}

function StatChips({ stats }: { stats: PeriodStats }) {
  const chips: Array<[string, string | null, "good" | "warn" | "bad" | "secondary"]> = [
    ["Tasks", stats.task_execution_pct === null ? null : `${stats.task_execution_pct}%`,
      stats.task_execution_pct === null ? "secondary" : stats.task_execution_pct >= 70 ? "good" : stats.task_execution_pct >= 40 ? "warn" : "bad"],
    ["Habits", stats.habit_completion_pct === null ? null : `${stats.habit_completion_pct}%`,
      stats.habit_completion_pct === null ? "secondary" : stats.habit_completion_pct >= 70 ? "good" : stats.habit_completion_pct >= 40 ? "warn" : "bad"],
    ["Mood", stats.avg_mood === null ? null : `${stats.avg_mood}/9`, "secondary"],
    ["Energy", stats.avg_energy === null ? null : `${stats.avg_energy}/9`, "secondary"],
    ["Sleep", stats.avg_sleep === null ? null : `${stats.avg_sleep}h`, "secondary"],
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map(([label, value, variant]) => (
        <Badge key={label} variant={value === null ? "outline" : variant}>
          {label}: {value ?? "—"}
        </Badge>
      ))}
    </div>
  );
}

export default async function ReviewsPage() {
  const supabase = await createClient();
  const user = await getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user!.id)
    .single();
  const today = todayInTz(profile?.timezone ?? undefined);
  const weekStart = weekStartStr(today);
  const weekEnd = addDaysStr(weekStart, 6);

  const [{ data: tasks }, { data: habits }, { data: habitLogs }, { data: wellbeing }, { data: reviews }] =
    await Promise.all([
      supabase.from("tasks").select("due_date, status, completed_at").gte("due_date", weekStart).lte("due_date", weekEnd),
      supabase.from("habits").select("id, cadence, target_count").eq("archived", false),
      supabase.from("habit_logs").select("habit_id, date, count").gte("date", weekStart).lte("date", weekEnd),
      supabase.from("wellbeing_logs").select("date, mood, energy, sleep_hours").gte("date", weekStart).lte("date", weekEnd),
      supabase.from("reviews").select("*").order("period_start", { ascending: false }).limit(20),
    ]);

  const statsFor = (start: string, end: string): PeriodStats => {
    const periodTasks = (tasks ?? []).filter(
      (t) => t.due_date && t.due_date >= start && t.due_date <= end
    );
    const dailyHabits = (habits ?? []).filter((h) => h.cadence === "daily");
    const periodLogs = (habitLogs ?? []).filter((l) => l.date >= start && l.date <= end);
    const days = Math.max(1, Math.min(
      (new Date(end + "T12:00Z").getTime() - new Date(start + "T12:00Z").getTime()) / 86_400_000 + 1,
      (new Date(today + "T12:00Z").getTime() - new Date(start + "T12:00Z").getTime()) / 86_400_000 + 1
    ));
    const habitDone = periodLogs.filter((l) => {
      const h = dailyHabits.find((dh) => dh.id === l.habit_id);
      return h && l.count >= h.target_count;
    }).length;
    const wb = (wellbeing ?? []).filter((w) => w.date >= start && w.date <= end);
    return {
      task_execution_pct: pct(periodTasks.filter((t) => t.status === "done").length, periodTasks.length),
      habit_completion_pct: pct(habitDone, dailyHabits.length * days),
      avg_mood: avg(wb.map((w) => w.mood).filter((m): m is number => m !== null)),
      avg_energy: avg(wb.map((w) => w.energy).filter((e): e is number => e !== null)),
      avg_sleep: avg(wb.map((w) => w.sleep_hours).filter((s): s is number => s !== null).map(Number)),
    };
  };

  const dailyStats = statsFor(today, today);
  const weeklyStats = statsFor(weekStart, weekEnd);
  const existingDaily = (reviews ?? []).find((r) => r.level === "daily" && r.period_start === today);
  const existingWeekly = (reviews ?? []).find((r) => r.level === "weekly" && r.period_start === weekStart);
  const past = (reviews ?? []).filter(
    (r) => !(r.level === "daily" && r.period_start === today) &&
           !(r.level === "weekly" && r.period_start === weekStart)
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Reviews</h1>
      <p className="text-muted-foreground -mt-2 text-sm">
        Capture → Review → Plan. Monthly, quarterly and annual reviews (with AI
        summaries) arrive in Phase 3.
      </p>

      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Daily</TabsTrigger>
          <TabsTrigger value="weekly">Weekly</TabsTrigger>
        </TabsList>

        <TabsContent value="daily">
          <Card>
            <CardHeader>
              <CardTitle>Daily review · {formatDay(today)}</CardTitle>
              <CardDescription>Pre-filled from today&apos;s data</CardDescription>
              <StatChips stats={dailyStats} />
            </CardHeader>
            <CardContent>
              <ReviewForm
                level="daily"
                periodStart={today}
                periodEnd={today}
                stats={dailyStats}
                defaults={parseDefaults(existingDaily)}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="weekly">
          <Card>
            <CardHeader>
              <CardTitle>
                Weekly review · {formatDay(weekStart)} – {formatDay(weekEnd)}
              </CardTitle>
              <CardDescription>Pre-filled from this week&apos;s data</CardDescription>
              <StatChips stats={weeklyStats} />
            </CardHeader>
            <CardContent>
              <ReviewForm
                level="weekly"
                periodStart={weekStart}
                periodEnd={weekEnd}
                stats={weeklyStats}
                defaults={parseDefaults(existingWeekly)}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {past.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Past reviews</h2>
          {past.map((review) => {
            const d = parseDefaults(review);
            return (
              <Card key={review.id}>
                <CardHeader className="flex-row items-center justify-between">
                  <CardTitle className="font-medium">
                    <Badge variant="outline" className="mr-2 uppercase">
                      {review.level}
                    </Badge>
                    {formatDay(review.period_start)}
                    {review.period_end !== review.period_start &&
                      ` – ${formatDay(review.period_end)}`}
                  </CardTitle>
                  {d.rating != null && <Badge variant="secondary">{d.rating}/5</Badge>}
                </CardHeader>
                {(d.wins || d.top_priority) && (
                  <CardContent className="text-muted-foreground text-sm">
                    {d.wins && <p>✅ {d.wins}</p>}
                    {d.top_priority && <p>🎯 {d.top_priority}</p>}
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
