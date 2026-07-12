import Link from "next/link";
import { BellIcon } from "lucide-react";

import { LifeGauge } from "@/components/charts/life-gauge";
import { RadarBalance } from "@/components/charts/radar-balance";
import { HabitQuickRow } from "@/components/dashboard/habit-quick-row";
import { QuickMood } from "@/components/dashboard/quick-mood";
import { StatTile } from "@/components/dashboard/stat-tile";
import { QuickCapture } from "@/components/tasks/quick-capture";
import { TaskItem } from "@/components/tasks/task-item";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { addDaysStr, dateRange, formatDay, todayInTz } from "@/lib/dates";
import { listTodayEvents } from "@/lib/google-calendar";
import { computeLifeScore, type LifeScoreWeights } from "@/lib/life-score";
import { computeStreak } from "@/lib/streaks";
import { createClient, getUser } from "@/lib/supabase/server";
import { computeXp, levelFromXp, type XpCounts } from "@/lib/xp";

export default async function DashboardPage() {
  const supabase = await createClient();
  const user = await getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user!.id)
    .single();
  const today = todayInTz(profile?.timezone ?? undefined);
  const days30Start = addDaysStr(today, -29);
  const last30 = dateRange(days30Start, today);

  const [
    { data: tasks },
    { data: habits },
    { data: habitLogs },
    { data: wellbeing },
    { data: metrics },
    { data: goals },
    { data: reminders },
    { data: lastYear },
  ] = await Promise.all([
    supabase.from("tasks").select("*")
      .or(`due_date.gte.${days30Start},completed_at.gte.${days30Start}`)
      .order("due_date"),
    supabase.from("habits").select("*").eq("archived", false).order("created_at"),
    supabase.from("habit_logs").select("habit_id, date, count").gte("date", addDaysStr(today, -370)),
    supabase.from("wellbeing_logs").select("*").gte("date", days30Start).order("date"),
    supabase.from("metrics_daily").select("date, key, value").eq("key", "steps").gte("date", days30Start),
    supabase.from("goals").select("domain, progress, status").eq("status", "active"),
    supabase.from("reminders").select("*").eq("active", true).order("created_at").limit(4),
    supabase.from("journal_entries").select("date, body_md")
      .in("date", [addDaysStr(today, -365), addDaysStr(today, -366)])
      .limit(1),
  ]);

  // Google Calendar (null when not connected/configured — card hides itself)
  const events = await listTodayEvents(supabase, profile?.timezone ?? "Asia/Kolkata");

  // ---- gamification: lifetime XP from real actions ---------------------------
  const countOf = async (
    table: "habit_logs" | "wellbeing_logs" | "journal_entries",
  ) => {
    const { count } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true });
    return count ?? 0;
  };
  const [doneTasksAll, habitCompletions, wellbeingEntries, journalEntries, allReviews] =
    await Promise.all([
      supabase.from("tasks").select("priority").eq("status", "done").limit(10000),
      countOf("habit_logs"),
      countOf("wellbeing_logs"),
      countOf("journal_entries"),
      supabase.from("reviews").select("level").limit(2000),
    ]);
  const xpCounts: XpCounts = {
    tasksByPriority: (doneTasksAll.data ?? []).reduce(
      (acc, t) => {
        const p = t.priority as keyof XpCounts["tasksByPriority"];
        acc[p] = (acc[p] ?? 0) + 1;
        return acc;
      },
      {} as XpCounts["tasksByPriority"]
    ),
    habitCompletions,
    wellbeingEntries,
    journalEntries,
    reviewsByLevel: (allReviews.data ?? []).reduce(
      (acc, r) => {
        const l = r.level as keyof XpCounts["reviewsByLevel"];
        acc[l] = (acc[l] ?? 0) + 1;
        return acc;
      },
      {} as XpCounts["reviewsByLevel"]
    ),
  };
  const levelInfo = levelFromXp(computeXp(xpCounts));

  // ---- today's slices -------------------------------------------------------
  const todayTasks = (tasks ?? []).filter(
    (t) =>
      (t.due_date && t.due_date <= today && t.status !== "done") ||
      (t.status === "done" && t.completed_at?.slice(0, 10) === today)
  );
  const todayWb = (wellbeing ?? []).find((w) => w.date === today) ?? null;

  const dailyHabits = (habits ?? []).filter((h) => h.cadence === "daily");
  const quickHabits = (habits ?? []).map((habit) => {
    const logs = (habitLogs ?? []).filter((l) => l.habit_id === habit.id);
    return {
      id: habit.id,
      name: habit.name,
      color: habit.color,
      target_count: habit.target_count,
      cadence: habit.cadence,
      todayCount: logs.find((l) => l.date === today)?.count ?? 0,
      streak: computeStreak(logs, habit.cadence, today, habit.target_count).current,
    };
  });

  // ---- life score -----------------------------------------------------------
  const dueToday = todayTasks.filter((t) => t.due_date === today || t.status === "done");
  const habitsDoneToday = quickHabits.filter(
    (h) => h.cadence === "daily" && h.todayCount >= h.target_count
  ).length;
  const score = computeLifeScore(
    {
      habitCompletion: dailyHabits.length === 0 ? null : habitsDoneToday / dailyHabits.length,
      taskExecution:
        dueToday.length === 0
          ? null
          : dueToday.filter((t) => t.status === "done").length / dueToday.length,
      mood: todayWb?.mood ?? null,
      energy: todayWb?.energy ?? null,
      sleepHours: todayWb?.sleep_hours === null ? null : Number(todayWb?.sleep_hours ?? NaN) || null,
      budgetAdherence: null, // finances land in Phase 2
    },
    profile?.life_score_weights as Partial<LifeScoreWeights> | null
  );

  // ---- 30-day series ----------------------------------------------------------
  const wbByDate = new Map((wellbeing ?? []).map((w) => [w.date, w]));
  const stepsByDate = new Map((metrics ?? []).map((m) => [m.date, m.value]));
  const tasksDoneByDate = new Map<string, number>();
  for (const t of tasks ?? []) {
    const d = t.completed_at?.slice(0, 10);
    if (d) tasksDoneByDate.set(d, (tasksDoneByDate.get(d) ?? 0) + 1);
  }
  const habitPctByDate = new Map<string, number>();
  if (dailyHabits.length > 0) {
    for (const date of last30) {
      const done = dailyHabits.filter((h) => {
        const log = (habitLogs ?? []).find((l) => l.habit_id === h.id && l.date === date);
        return log && log.count >= h.target_count;
      }).length;
      habitPctByDate.set(date, Math.round((done / dailyHabits.length) * 100));
    }
  }

  const series = (get: (d: string) => number | null) =>
    last30.map((d) => ({ value: get(d) }));
  const latest = (get: (d: string) => number | null): number | null => {
    for (let i = last30.length - 1; i >= 0; i--) {
      const v = get(last30[i]);
      if (v !== null) return v;
    }
    return null;
  };
  const fmt = (v: number | null, suffix = "") => (v === null ? "—" : `${v}${suffix}`);

  const getMood = (d: string) => wbByDate.get(d)?.mood ?? null;
  const getEnergy = (d: string) => wbByDate.get(d)?.energy ?? null;
  const getSleep = (d: string) => {
    const s = wbByDate.get(d)?.sleep_hours;
    return s == null ? null : Number(s);
  };
  const getSteps = (d: string) => stepsByDate.get(d) ?? null;
  const getTasksDone = (d: string) => tasksDoneByDate.get(d) ?? 0;
  const getHabitPct = (d: string) => habitPctByDate.get(d) ?? null;

  // ---- radar: average active-goal progress per domain --------------------------
  const DOMAINS = ["health", "work", "learning", "money", "mind", "relationships"];
  const radar = DOMAINS.map((domain) => {
    const domainGoals = (goals ?? []).filter((g) => g.domain === domain);
    return {
      domain: domain[0].toUpperCase() + domain.slice(1),
      score:
        domainGoals.length === 0
          ? 0
          : Math.round(
              domainGoals.reduce((sum, g) => sum + g.progress, 0) / domainGoals.length
            ),
    };
  });

  const memory = (lastYear ?? [])[0] ?? null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">
          {profile?.display_name ? `Hey ${profile.display_name}` : "Today"}
        </h1>
        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-2"
            title={`${levelInfo.currentLevelXp}/${levelInfo.nextLevelXp} XP into level ${levelInfo.level}`}
          >
            <Badge>Lv {levelInfo.level}</Badge>
            <Progress value={levelInfo.progress * 100} className="h-1.5 w-20" />
            <span className="text-muted-foreground text-xs tabular-nums">
              {levelInfo.xp.toLocaleString("en-IN")} XP
            </span>
          </div>
          <span className="text-muted-foreground text-sm">{formatDay(today)}</span>
        </div>
      </div>

      <QuickCapture />

      {/* Row 1: gauge + radar + quick entry */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="items-center justify-center">
          <LifeGauge score={score} />
          <p className="text-muted-foreground -mt-2 text-center text-xs">
            Habits · tasks · mood · energy · sleep
            <br />
            weights in{" "}
            <Link href="/settings" className="text-primary hover:underline">
              Settings
            </Link>
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Life balance</CardTitle>
            <CardDescription>Average progress of active goals per domain</CardDescription>
          </CardHeader>
          <CardContent>
            <RadarBalance data={radar} height={190} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>How are you right now?</CardTitle>
            <CardDescription>
              {todayWb?.mood ? "Logged — tap to adjust" : "One tap to log mood & energy"}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <QuickMood mood={todayWb?.mood ?? null} energy={todayWb?.energy ?? null} />
            <div>
              <p className="mb-1.5 text-xs font-medium">Upcoming reminders</p>
              <div className="flex flex-col gap-1">
                {(reminders ?? []).map((r) => (
                  <div key={r.id} className="text-muted-foreground flex items-center gap-2 text-xs">
                    <BellIcon className="size-3 shrink-0" />
                    <span className="truncate">{r.title}</span>
                    <Badge variant="outline" className="ml-auto shrink-0">
                      {r.channel}
                    </Badge>
                  </div>
                ))}
                {(reminders ?? []).length === 0 && (
                  <p className="text-muted-foreground text-xs">
                    None yet — add one in Settings.
                  </p>
                )}
              </div>
            </div>
            {events !== null && (
              <div>
                <p className="mb-1.5 text-xs font-medium">Today&apos;s calendar</p>
                <div className="flex flex-col gap-1">
                  {events.map((event) => (
                    <div key={event.id} className="text-muted-foreground flex items-center gap-2 text-xs">
                      <span className="text-foreground w-11 shrink-0 tabular-nums">
                        {event.allDay ? "all day" : event.start.slice(11, 16)}
                      </span>
                      <span className="truncate">{event.summary}</span>
                    </div>
                  ))}
                  {events.length === 0 && (
                    <p className="text-muted-foreground text-xs">No events today.</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 2: sparkline tiles */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="Mood" value={fmt(latest(getMood), "/9")} data={series(getMood)} color="var(--chart-2)" />
        <StatTile label="Energy" value={fmt(latest(getEnergy), "/9")} data={series(getEnergy)} color="var(--chart-3)" />
        <StatTile label="Sleep" value={fmt(latest(getSleep), "h")} data={series(getSleep)} color="var(--chart-1)" />
        <StatTile label="Steps" value={fmt(latest(getSteps))} data={series(getSteps)} color="var(--chart-5)" />
        <StatTile label="Tasks done" value={fmt(getTasksDone(today))} sub="today" data={series(getTasksDone)} color="var(--chart-1)" />
        <StatTile label="Habits" value={fmt(getHabitPct(today), "%")} sub="today" data={series(getHabitPct)} color="var(--chart-2)" />
      </div>

      {/* Row 3: today's tasks + habits */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Today&apos;s tasks</CardTitle>
            <Link href="/tasks" className="text-primary text-xs hover:underline">
              All tasks →
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {todayTasks.slice(0, 8).map((task) => (
              <TaskItem key={task.id} task={task} />
            ))}
            {todayTasks.length === 0 && (
              <p className="text-muted-foreground py-4 text-center text-sm">
                Clear runway. Capture something ↑
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Today&apos;s habits</CardTitle>
            <Link href="/habits" className="text-primary text-xs hover:underline">
              All habits →
            </Link>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {quickHabits.map((habit) => (
              <HabitQuickRow key={habit.id} habit={habit} />
            ))}
            {quickHabits.length === 0 && (
              <p className="text-muted-foreground py-4 text-center text-sm">
                No habits yet — <Link href="/habits" className="text-primary hover:underline">create one</Link>.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* This day last year */}
      {memory && (
        <Card>
          <CardHeader>
            <CardTitle>This day last year · {formatDay(memory.date)}</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground text-sm italic">
            “{memory.body_md.length > 280 ? memory.body_md.slice(0, 280) + "…" : memory.body_md}”
          </CardContent>
        </Card>
      )}
    </div>
  );
}
