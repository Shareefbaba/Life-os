"use client";

import * as React from "react";
import { toast } from "sonner";

import {
  resetLifeScoreWeights,
  updateLifeScoreWeights,
} from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  DEFAULT_LIFE_SCORE_WEIGHTS,
  type LifeScoreWeights,
} from "@/lib/life-score";

const LABELS: Record<keyof LifeScoreWeights, string> = {
  habits: "Habit completion",
  tasks: "Task execution",
  mood: "Mood",
  energy: "Energy",
  sleep: "Sleep",
  budget: "Budget adherence (Phase 2)",
};

export function WeightsForm({ initial }: { initial: Partial<LifeScoreWeights> | null }) {
  const [weights, setWeights] = React.useState<LifeScoreWeights>({
    ...DEFAULT_LIFE_SCORE_WEIGHTS,
    ...(initial ?? {}),
  });
  const [pending, startTransition] = React.useTransition();

  const total = Object.values(weights).reduce((a, b) => a + b, 0);

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) => {
        startTransition(async () => {
          const result = await updateLifeScoreWeights(formData);
          if (result?.error) toast.error(result.error);
          else toast.success("Weights saved (normalized to 100%)");
        });
      }}
    >
      {(Object.keys(LABELS) as Array<keyof LifeScoreWeights>).map((key) => (
        <div key={key} className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor={`w-${key}`}>{LABELS[key]}</Label>
            <span className="text-muted-foreground text-xs tabular-nums">
              {total > 0 ? Math.round((weights[key] / total) * 100) : 0}%
            </span>
          </div>
          <Slider
            id={`w-${key}`}
            min={0}
            max={100}
            step={5}
            value={[Math.round(weights[key] * 100)]}
            onValueChange={([v]) => setWeights({ ...weights, [key]: v / 100 })}
          />
          <input type="hidden" name={key} value={weights[key]} />
        </div>
      ))}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save weights"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            startTransition(async () => {
              const r = await resetLifeScoreWeights();
              if (r?.error) toast.error(r.error);
              else {
                setWeights(DEFAULT_LIFE_SCORE_WEIGHTS);
                toast.success("Reset to defaults");
              }
            })
          }
        >
          Reset
        </Button>
      </div>
    </form>
  );
}
