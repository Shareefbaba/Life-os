"use client";

import * as React from "react";
import { toast } from "sonner";

import { saveReview } from "@/app/(app)/reviews/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type ReviewDefaults = {
  wins?: string;
  drains?: string;
  rating?: number | null;
  insight?: string;
  top_priority?: string;
  adjustments?: string;
};

export function ReviewForm({
  level,
  periodStart,
  periodEnd,
  stats,
  defaults,
}: {
  level: "daily" | "weekly" | "monthly" | "quarterly" | "annual";
  periodStart: string;
  periodEnd: string;
  stats: Record<string, unknown>;
  defaults: ReviewDefaults;
}) {
  const [rating, setRating] = React.useState<number | null>(defaults.rating ?? null);
  const [pending, startTransition] = React.useTransition();

  const noun = {
    daily: "day",
    weekly: "week",
    monthly: "month",
    quarterly: "quarter",
    annual: "year",
  }[level];

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) => {
        startTransition(async () => {
          const result = await saveReview(formData);
          if (result?.error) toast.error(result.error);
          else toast.success("Review saved");
        });
      }}
    >
      <input type="hidden" name="level" value={level} />
      <input type="hidden" name="period_start" value={periodStart} />
      <input type="hidden" name="period_end" value={periodEnd} />
      <input type="hidden" name="stats" value={JSON.stringify(stats)} />
      {rating !== null && <input type="hidden" name="rating" value={rating} />}

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold">1 · Capture</legend>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${level}-wins`}>What went well?</Label>
          <Textarea id={`${level}-wins`} name="wins" rows={2} defaultValue={defaults.wins} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${level}-drains`}>What got in the way?</Label>
          <Textarea id={`${level}-drains`} name="drains" rows={2} defaultValue={defaults.drains} />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold">2 · Review</legend>
        <div className="flex flex-col gap-1.5">
          <Label>Rate the {noun} (1–5)</Label>
          <div className="flex gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                onClick={() => setRating(n)}
                className={cn(
                  "flex size-9 items-center justify-center rounded-md border text-sm font-medium transition-colors",
                  rating === n
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:border-primary/50"
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${level}-insight`}>Biggest insight</Label>
          <Textarea id={`${level}-insight`} name="insight" rows={2} defaultValue={defaults.insight} />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold">3 · Plan</legend>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${level}-priority`}>
            Top priority for the next {noun}
          </Label>
          <Textarea
            id={`${level}-priority`}
            name="top_priority"
            rows={1}
            defaultValue={defaults.top_priority}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${level}-adjust`}>What will you change?</Label>
          <Textarea
            id={`${level}-adjust`}
            name="adjustments"
            rows={2}
            defaultValue={defaults.adjustments}
          />
        </div>
      </fieldset>

      <Button type="submit" disabled={pending} className="self-end">
        {pending ? "Saving…" : "Save review"}
      </Button>
    </form>
  );
}
