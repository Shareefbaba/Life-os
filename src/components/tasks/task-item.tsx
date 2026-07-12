"use client";

import * as React from "react";
import { CheckIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { deleteTask, toggleTaskDone } from "@/app/(app)/tasks/actions";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

const PRIORITY_VARIANT: Record<string, "bad" | "warn" | "secondary" | "outline"> = {
  urgent: "bad",
  high: "warn",
  medium: "secondary",
  low: "outline",
};

export function TaskItem({ task }: { task: Tables<"tasks"> }) {
  const [optimisticDone, setOptimisticDone] = React.useOptimistic(
    task.status === "done"
  );
  const [, startTransition] = React.useTransition();

  const toggle = () => {
    startTransition(async () => {
      setOptimisticDone(!optimisticDone);
      const result = await toggleTaskDone(task.id, !optimisticDone);
      if (result?.error) toast.error(result.error);
    });
  };

  return (
    <div className="group flex items-center gap-3 rounded-lg border px-3 py-2">
      <button
        type="button"
        onClick={toggle}
        aria-label={optimisticDone ? "Mark not done" : "Mark done"}
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
          optimisticDone
            ? "border-good bg-good text-white"
            : "border-input hover:border-primary"
        )}
      >
        {optimisticDone && <CheckIcon className="size-3.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-sm",
            optimisticDone && "text-muted-foreground line-through"
          )}
        >
          {task.title}
        </p>
        {(task.tags.length > 0 || task.est_minutes) && (
          <p className="text-muted-foreground truncate text-xs">
            {task.tags.map((t) => `#${t}`).join(" ")}
            {task.est_minutes ? ` · ${task.est_minutes}m` : ""}
          </p>
        )}
      </div>
      {task.priority !== "medium" && (
        <Badge variant={PRIORITY_VARIANT[task.priority] ?? "secondary"}>
          {task.priority}
        </Badge>
      )}
      <button
        type="button"
        aria-label="Delete task"
        onClick={() => {
          void deleteTask(task.id).then((r) => {
            if (r?.error) toast.error(r.error);
          });
        }}
        className="text-muted-foreground hover:text-bad opacity-0 transition-opacity group-hover:opacity-100"
      >
        <Trash2Icon className="size-4" />
      </button>
    </div>
  );
}
