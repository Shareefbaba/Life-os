"use client";

import * as React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { toast } from "sonner";

import { setTaskStatus } from "@/app/(app)/tasks/actions";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

type Task = Tables<"tasks">;

const COLUMNS = [
  { key: "backlog", label: "Backlog" },
  { key: "doing", label: "Doing" },
  { key: "done", label: "Done" },
] as const;

type ColumnKey = (typeof COLUMNS)[number]["key"];

/** todo + backlog share the Backlog column; done keeps only recent items. */
function columnOf(task: Task): ColumnKey {
  if (task.status === "doing") return "doing";
  if (task.status === "done") return "done";
  return "backlog";
}

/**
 * Kanban with HTML5 drag-and-drop (desktop) and arrow buttons (mobile,
 * where drag events don't fire). Optimistic column moves.
 */
export function Kanban({ tasks }: { tasks: Task[] }) {
  const [optimistic, moveOptimistic] = React.useOptimistic(
    tasks,
    (state, { id, column }: { id: string; column: ColumnKey }) =>
      state.map((t) =>
        t.id === id ? { ...t, status: column === "backlog" ? "todo" : column } : t
      )
  );
  const [, startTransition] = React.useTransition();
  const [dragOver, setDragOver] = React.useState<ColumnKey | null>(null);

  const move = (id: string, column: ColumnKey) => {
    startTransition(async () => {
      moveOptimistic({ id, column });
      const result = await setTaskStatus(id, column === "backlog" ? "todo" : column);
      if (result?.error) toast.error(result.error);
    });
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {COLUMNS.map((col, colIndex) => {
        const items = optimistic.filter((t) => columnOf(t) === col.key);
        return (
          <div
            key={col.key}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(col.key);
            }}
            onDragLeave={() => setDragOver(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(null);
              const id = e.dataTransfer.getData("text/task-id");
              if (id) move(id, col.key);
            }}
            className={cn(
              "bg-card/50 flex min-h-40 flex-col gap-2 rounded-xl border p-3 transition-colors",
              dragOver === col.key && "border-primary/60 bg-accent/40"
            )}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">{col.label}</h3>
              <Badge variant="secondary">{items.length}</Badge>
            </div>
            {items.map((task) => (
              <div
                key={task.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/task-id", task.id)}
                className="bg-card group cursor-grab rounded-lg border p-2.5 shadow-xs active:cursor-grabbing"
              >
                <p
                  className={cn(
                    "text-sm",
                    task.status === "done" && "text-muted-foreground line-through"
                  )}
                >
                  {task.title}
                </p>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-muted-foreground text-xs">
                    {task.due_date ?? ""}
                    {task.tags.length > 0 && ` · ${task.tags.map((t) => `#${t}`).join(" ")}`}
                  </span>
                  <span className="flex gap-1 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                    {colIndex > 0 && (
                      <button
                        type="button"
                        aria-label="Move left"
                        onClick={() => move(task.id, COLUMNS[colIndex - 1].key)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <ChevronLeftIcon className="size-4" />
                      </button>
                    )}
                    {colIndex < COLUMNS.length - 1 && (
                      <button
                        type="button"
                        aria-label="Move right"
                        onClick={() => move(task.id, COLUMNS[colIndex + 1].key)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <ChevronRightIcon className="size-4" />
                      </button>
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
