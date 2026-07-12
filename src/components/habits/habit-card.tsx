"use client";

import * as React from "react";
import { ArchiveIcon, CheckIcon, FlameIcon } from "lucide-react";
import { toast } from "sonner";

import { setHabitArchived, tapHabit } from "@/app/(app)/habits/actions";
import { CalendarHeatmap } from "@/components/charts/calendar-heatmap";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

export type HabitWithData = Tables<"habits"> & {
  logs: Array<{ date: string; count: number }>;
  todayCount: number;
  streak: { current: number; longest: number };
};

export function HabitCard({
  habit,
  today,
  heatmapFrom,
}: {
  habit: HabitWithData;
  today: string;
  heatmapFrom: string;
}) {
  const doneToday = habit.todayCount >= habit.target_count;
  const [optimisticDone, setOptimisticDone] = React.useOptimistic(doneToday);
  const [, startTransition] = React.useTransition();

  const tap = () => {
    startTransition(async () => {
      // single-tap habits toggle; multi-count habits step toward target
      if (habit.target_count === 1) setOptimisticDone(!optimisticDone);
      const result = await tapHabit(habit.id);
      if (result?.error) toast.error(result.error);
    });
  };

  const color = habit.color ?? "#7c79eb";

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-3">
        <button
          type="button"
          onClick={tap}
          aria-label={`Log ${habit.name} for today`}
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full border-2 transition-all",
            optimisticDone ? "text-white" : "hover:scale-105"
          )}
          style={{
            borderColor: color,
            background: optimisticDone ? color : "transparent",
          }}
        >
          {optimisticDone ? (
            <CheckIcon className="size-4" />
          ) : habit.target_count > 1 ? (
            <span className="text-xs font-semibold tabular-nums" style={{ color }}>
              {habit.todayCount}/{habit.target_count}
            </span>
          ) : null}
        </button>
        <div className="min-w-0 flex-1">
          <CardTitle className="truncate">{habit.name}</CardTitle>
          <p className="text-muted-foreground text-xs">
            {habit.cadence === "weekly"
              ? `${habit.target_count}× / week`
              : habit.target_count > 1
                ? `${habit.target_count}× / day`
                : "daily"}
          </p>
        </div>
        <Badge variant={habit.streak.current > 0 ? "good" : "secondary"} title="Current streak">
          <FlameIcon className="size-3" />
          {habit.streak.current}
          {habit.cadence === "weekly" ? "w" : "d"}
        </Badge>
        <button
          type="button"
          aria-label="Archive habit"
          title="Archive habit"
          onClick={() =>
            startTransition(async () => {
              const r = await setHabitArchived(habit.id, true);
              if (r?.error) toast.error(r.error);
            })
          }
          className="text-muted-foreground hover:text-foreground"
        >
          <ArchiveIcon className="size-4" />
        </button>
      </CardHeader>
      <CardContent>
        <CalendarHeatmap
          data={habit.logs.map((l) => ({ day: l.date, value: l.count }))}
          from={heatmapFrom}
          to={today}
          color={color}
          height={130}
        />
        <p className="text-muted-foreground mt-1 text-xs">
          Longest streak: {habit.streak.longest}
          {habit.cadence === "weekly" ? " weeks" : " days"}
        </p>
      </CardContent>
    </Card>
  );
}
