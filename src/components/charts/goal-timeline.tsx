"use client";

import Link from "next/link";

import { diffDays, formatDay, todayInTz } from "@/lib/dates";
import { cn } from "@/lib/utils";

export type TimelineGoal = {
  id: string;
  title: string;
  level: string;
  start: string;
  end: string;
  progress: number;
  status: string;
};

/**
 * Year Gantt: one row per goal, bar spanning created→target date, fill =
 * progress. Pure divs on a % scale so it stays responsive.
 */
export function GoalTimeline({
  goals,
  rangeStart,
  rangeEnd,
}: {
  goals: TimelineGoal[];
  rangeStart: string;
  rangeEnd: string;
}) {
  const total = Math.max(1, diffDays(rangeStart, rangeEnd));
  const today = todayInTz();
  const todayPct = (diffDays(rangeStart, today) / total) * 100;

  const months: Array<{ label: string; pct: number }> = [];
  for (let m = 0; m < 12; m++) {
    const d = `${rangeStart.slice(0, 4)}-${String(m + 1).padStart(2, "0")}-01`;
    if (d >= rangeStart && d <= rangeEnd) {
      months.push({
        label: formatDay(d).split(" ").pop() ?? "",
        pct: (diffDays(rangeStart, d) / total) * 100,
      });
    }
  }

  return (
    <div className="relative overflow-x-auto">
      <div className="min-w-[560px]">
        {/* month ruler */}
        <div className="text-muted-foreground relative mb-2 h-4 text-[10px]">
          {months.map((m) => (
            <span key={m.label} className="absolute" style={{ left: `${m.pct}%` }}>
              {m.label}
            </span>
          ))}
        </div>
        <div className="relative flex flex-col gap-2">
          {/* today marker */}
          {todayPct >= 0 && todayPct <= 100 && (
            <div
              className="bg-primary/50 absolute inset-y-0 z-10 w-px"
              style={{ left: `${todayPct}%` }}
              title={`Today · ${formatDay(today)}`}
            />
          )}
          {goals.map((goal) => {
            const startPct = Math.max(0, (diffDays(rangeStart, goal.start) / total) * 100);
            const endPct = Math.min(100, (diffDays(rangeStart, goal.end) / total) * 100);
            const width = Math.max(1.5, endPct - startPct);
            return (
              <Link
                key={goal.id}
                href={`/goals#${goal.id}`}
                className="group grid grid-cols-[9rem_1fr] items-center gap-3 sm:grid-cols-[13rem_1fr]"
              >
                <span className="truncate text-xs font-medium group-hover:underline">
                  {goal.title}
                </span>
                <div className="bg-muted relative h-4 rounded-full">
                  <div
                    className={cn(
                      "absolute inset-y-0 overflow-hidden rounded-full",
                      goal.status === "completed" ? "bg-good/25" : "bg-primary/20"
                    )}
                    style={{ left: `${startPct}%`, width: `${width}%` }}
                    title={`${goal.title}: ${Math.round(goal.progress)}% · ${formatDay(goal.start)} → ${formatDay(goal.end)}`}
                  >
                    <div
                      className={cn(
                        "h-full rounded-full",
                        goal.status === "completed" ? "bg-good" : "bg-primary"
                      )}
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
