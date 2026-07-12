"use client";

import * as React from "react";
import { CheckIcon, FlameIcon } from "lucide-react";
import { toast } from "sonner";

import { tapHabit } from "@/app/(app)/habits/actions";
import { cn } from "@/lib/utils";

export type QuickHabit = {
  id: string;
  name: string;
  color: string | null;
  target_count: number;
  todayCount: number;
  streak: number;
  cadence: string;
};

/** Compact tap-to-check habit row for the dashboard. */
export function HabitQuickRow({ habit }: { habit: QuickHabit }) {
  const done = habit.todayCount >= habit.target_count;
  const [optimisticDone, setOptimisticDone] = React.useOptimistic(done);
  const [, startTransition] = React.useTransition();
  const color = habit.color ?? "#7c79eb";

  return (
    <button
      type="button"
      onClick={() =>
        startTransition(async () => {
          if (habit.target_count === 1) setOptimisticDone(!optimisticDone);
          const result = await tapHabit(habit.id);
          if (result?.error) toast.error(result.error);
        })
      }
      className="hover:bg-accent/50 flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors"
    >
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-white transition-colors"
        )}
        style={{
          borderColor: color,
          background: optimisticDone ? color : "transparent",
        }}
      >
        {optimisticDone && <CheckIcon className="size-3.5" />}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-sm",
          optimisticDone && "text-muted-foreground"
        )}
      >
        {habit.name}
        {habit.target_count > 1 && (
          <span className="text-muted-foreground ml-1 text-xs tabular-nums">
            {habit.todayCount}/{habit.target_count}
          </span>
        )}
      </span>
      {habit.streak > 0 && (
        <span className="text-good flex items-center gap-0.5 text-xs tabular-nums">
          <FlameIcon className="size-3.5" />
          {habit.streak}
          {habit.cadence === "weekly" ? "w" : ""}
        </span>
      )}
    </button>
  );
}
