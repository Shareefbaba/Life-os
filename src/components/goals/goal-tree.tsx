"use client";

import * as React from "react";
import { CheckCircle2Icon, MinusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import {
  createKeyResult,
  deleteGoal,
  setGoalStatus,
  updateKeyResultCurrent,
} from "@/app/(app)/goals/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

export type GoalNode = Tables<"goals"> & {
  children: GoalNode[];
  keyResults: Tables<"key_results">[];
};

const DOMAIN_LABEL: Record<string, string> = {
  health: "Health",
  work: "Work",
  learning: "Learning",
  money: "Money",
  mind: "Mind",
  relationships: "Relationships",
};

export function GoalTree({ nodes }: { nodes: GoalNode[] }) {
  return (
    <div className="flex flex-col gap-3">
      {nodes.map((node) => (
        <GoalCard key={node.id} node={node} depth={0} />
      ))}
    </div>
  );
}

function GoalCard({ node, depth }: { node: GoalNode; depth: number }) {
  const [, startTransition] = React.useTransition();
  const done = node.status === "completed";

  return (
    <div
      id={node.id}
      className={cn(
        "bg-card rounded-xl border p-3 sm:p-4",
        depth > 0 && "ml-3 sm:ml-6"
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="uppercase">
              {node.level}
            </Badge>
            {node.domain && <Badge variant="secondary">{DOMAIN_LABEL[node.domain]}</Badge>}
            <h3 className={cn("text-sm font-semibold", done && "text-muted-foreground line-through")}>
              {node.title}
            </h3>
          </div>
          {node.objective && (
            <p className="text-muted-foreground mt-1 text-xs">{node.objective}</p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={done ? "Reopen goal" : "Mark goal completed"}
            title={done ? "Reopen goal" : "Mark goal completed"}
            onClick={() =>
              startTransition(async () => {
                const r = await setGoalStatus(node.id, done ? "active" : "completed");
                if (r?.error) toast.error(r.error);
              })
            }
            className={cn(
              "transition-colors",
              done ? "text-good" : "text-muted-foreground hover:text-good"
            )}
          >
            <CheckCircle2Icon className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Delete goal"
            title="Delete goal"
            onClick={() =>
              startTransition(async () => {
                if (!confirm(`Delete goal "${node.title}"?`)) return;
                const r = await deleteGoal(node.id);
                if (r?.error) toast.error(r.error);
              })
            }
            className="text-muted-foreground hover:text-bad transition-colors"
          >
            <Trash2Icon className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <Progress
          value={node.progress}
          className="h-1.5"
          indicatorClassName={done ? "bg-good" : undefined}
        />
        <span className="text-muted-foreground w-10 text-right text-xs tabular-nums">
          {Math.round(node.progress)}%
        </span>
      </div>

      {node.keyResults.length > 0 && (
        <div className="mt-3 flex flex-col gap-1.5">
          {node.keyResults.map((kr) => (
            <KeyResultRow key={kr.id} kr={kr} />
          ))}
        </div>
      )}
      {node.level === "quarter" && <AddKeyResult goalId={node.id} />}

      {node.children.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {node.children.map((child) => (
            <GoalCard key={child.id} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

function KeyResultRow({ kr }: { kr: Tables<"key_results"> }) {
  const [, startTransition] = React.useTransition();
  const pct = kr.target > 0 ? Math.min(100, (kr.current / kr.target) * 100) : 0;

  const bump = (delta: number) => {
    startTransition(async () => {
      const r = await updateKeyResultCurrent(kr.id, Math.max(0, kr.current + delta));
      if (r?.error) toast.error(r.error);
    });
  };

  return (
    <div className="bg-muted/40 flex items-center gap-2 rounded-lg px-2.5 py-1.5">
      <span className="min-w-0 flex-1 truncate text-xs">{kr.description}</span>
      <span className="text-muted-foreground text-xs tabular-nums">
        {kr.current}/{kr.target}
        {kr.metric ? ` ${kr.metric}` : ""}
      </span>
      <Progress value={pct} className="h-1 w-14" />
      <button type="button" aria-label="Decrement" onClick={() => bump(-1)} className="text-muted-foreground hover:text-foreground">
        <MinusIcon className="size-3.5" />
      </button>
      <button type="button" aria-label="Increment" onClick={() => bump(1)} className="text-muted-foreground hover:text-foreground">
        <PlusIcon className="size-3.5" />
      </button>
    </div>
  );
}

function AddKeyResult({ goalId }: { goalId: string }) {
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground mt-2 h-7 px-2 text-xs"
        onClick={() => setOpen(true)}
      >
        <PlusIcon className="size-3.5" /> Key result
      </Button>
    );
  }

  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-2"
      action={(formData) => {
        startTransition(async () => {
          const r = await createKeyResult(formData);
          if (r?.error) toast.error(r.error);
          else setOpen(false);
        });
      }}
    >
      <input type="hidden" name="goal_id" value={goalId} />
      <Input name="description" placeholder="Key result" required className="h-8 flex-1 text-xs" />
      <Input name="metric" placeholder="unit" className="h-8 w-20 text-xs" />
      <Input name="target" type="number" placeholder="target" required min={1} className="h-8 w-24 text-xs" />
      <Button type="submit" size="sm" disabled={pending}>
        Add
      </Button>
    </form>
  );
}
