import { AiSummaryPanel } from "@/components/reviews/ai-summary";
import { ReviewForm, type ReviewDefaults } from "@/components/reviews/review-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  addDaysStr,
  formatDay,
  monthStartStr,
  quarterOf,
  todayInTz,
  weekStartStr,
} from "@/lib/dates";
import { createClient, getUser } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export const metadata = { title: "Reviews" };

type Level = "daily" | "weekly" | "monthly" | "quarterly" | "annual";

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

const LOWER_LEVEL: Record<Level, Level | null> = {
  daily: null,
  weekly: "daily",
  monthly: "weekly",
  quarterly: "monthly",
  annual: "quarterly",
};

export default async function ReviewsPage() {
  const supabase = await createClient();
  const user = await getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user!.id)
    .single();
  const today = todayInTz(profile?.timezone ?? undefined);

  // period boundaries for every level
  const weekStart = weekStartStr(today);
  const monthStart = monthStartStr(today);
  const q = quarterOf(today);
  const year = today.slice(0, 4);
  const monthEnd = addDaysStr(
    monthStart.slice(5, 7) === "12"
      ? `${Number(year) + 1}-01-01`
      : `${year}-${String(Number(monthStart.slice(5, 7)) + 1).padStart(2, "0")}-01`,
    -1
  );

  const periods: Record<Level, { start: string; end: string; label: string }> = {
    daily: { start: today, end: today, label: formatDay(today) },
    weekly: { start: weekStart, end: addDaysStr(weekStart, 6), label: `${formatDay(weekStart)} – ${formatDay(addDaysStr(weekStart, 6))}` },
    monthly: { start: monthStart, end: monthEnd, label: today.slice(0, 7) },
    quarterly: { start: q.start, end: q.end, label: `Q${q.quarter} ${year}` },
    annual: { start: `${year}-01-01`, end: `${year}-12-31`, label: year },
  };

  const yearStart = `${year}-01-01`;
  const [{ data: tasks }, { data: habits }, { data: habitLogs }, { data: wellbeing }, { data: reviews }] =
    await Promise.all([
      supabase.from("tasks").select("due_date, status").gte("due_date", yearStart).limit(5000),
      supabase.from("habits").select("id, cadence, target_count").eq("archived", false),
      supabase.from("habit_logs").select("habit_id, date, count").gte("date", yearStart).limit(10000),
      supabase.from("wellbeing_logs").select("date, mood, energy, sleep_hours").gte("date", yearStart),
      supabase.from("reviews").select("*").order("period_start", { ascending: false }).limit(60),
    ]);

  const dailyHabits = (habits ?? []).filter((h) => h.cadence === "daily");

  const statsFor = (start: string, end: string): PeriodStats => {
    const effectiveEnd = end < today ? end : today;
    const periodTasks = (tasks ?? []).filter(
      (t) => t.due_date && t.due_date >= start && t.due_date <= end
    );
    const periodLogs = (habitLogs ?? []).filter((l) => l.date >= start && l.date <= end);
    const days = Math.max(
      1,
      Math.round(
        (new Date(effectiveEnd + "T12:00Z").getTime() - new Date(start + "T12:00Z").getTime()) /
          86_400_000
      ) + 1
    );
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

  const levels: Level[] = ["daily", "weekly", "monthly", "quarterly", "annual"];

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Reviews</h1>
      <p className="text-muted-foreground -mt-2 text-sm">
        The same Capture → Review → Plan structure at every level; each level
        reads the one below it.
      </p>

      <Tabs defaultValue="daily">
        <TabsList>
          {levels.map((level) => (
            <TabsTrigger key={level} value={level} className="capitalize">
              {level}
            </TabsTrigger>
          ))}
        </TabsList>

        {levels.map((level) => {
          const period = periods[level];
          const stats = statsFor(period.start, period.end);
          const existing = (reviews ?? []).find(
            (r) => r.level === level && r.period_start === period.start
          );
          const lower = LOWER_LEVEL[level];
          const lowerReviews = lower
            ? (reviews ?? []).filter(
                (r) =>
                  r.level === lower &&
                  r.period_start >= period.start &&
                  r.period_end <= period.end
              )
            : [];

          return (
            <TabsContent key={level} value={level} className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="capitalize">
                    {level} review · {period.label}
                  </CardTitle>
                  <CardDescription>Pre-filled from this period&apos;s data</CardDescription>
                  <StatChips stats={stats} />
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  {level !== "daily" && (
                    <AiSummaryPanel
                      level={level}
                      periodStart={period.start}
                      periodEnd={period.end}
                      summary={existing?.ai_summary ?? null}
                    />
                  )}
                  <ReviewForm
                    level={level}
                    periodStart={period.start}
                    periodEnd={period.end}
                    stats={stats}
                    defaults={parseDefaults(existing)}
                  />
                </CardContent>
              </Card>

              {lowerReviews.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h2 className="text-sm font-semibold capitalize">
                    {lower} reviews in this period
                  </h2>
                  {lowerReviews.map((review) => {
                    const d = parseDefaults(review);
                    return (
                      <Card key={review.id}>
                        <CardHeader className="flex-row items-center justify-between">
                          <CardTitle className="font-medium">
                            {formatDay(review.period_start)}
                            {review.period_end !== review.period_start &&
                              ` – ${formatDay(review.period_end)}`}
                          </CardTitle>
                          {d.rating != null && <Badge variant="secondary">{d.rating}/5</Badge>}
                        </CardHeader>
                        {(d.wins || d.top_priority || review.ai_summary) && (
                          <CardContent className="text-muted-foreground flex flex-col gap-1 text-sm">
                            {d.wins && <p>✅ {d.wins}</p>}
                            {d.top_priority && <p>🎯 {d.top_priority}</p>}
                            {review.ai_summary && (
                              <p className="italic">
                                “{review.ai_summary.slice(0, 220)}
                                {review.ai_summary.length > 220 ? "…" : ""}”
                              </p>
                            )}
                          </CardContent>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
