"use client";

import * as React from "react";
import { toast } from "sonner";

import { saveWellbeing } from "@/app/(app)/wellbeing/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

const QUICK_TAGS = ["workout", "coffee", "stress", "social", "travel", "sick"];

function ScaleButtons({
  name,
  value,
  onChange,
  max = 9,
  goodHigh = true,
}: {
  name: string;
  value: number | null;
  onChange: (v: number) => void;
  max?: number;
  goodHigh?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={name}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => {
        const active = value === n;
        // semantic gradient: low = bad, high = good (or flat accent)
        const tone =
          !goodHigh || max <= 5
            ? "var(--primary)"
            : n <= 3
              ? "var(--bad)"
              : n <= 6
                ? "var(--warn)"
                : "var(--good)";
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(n)}
            className={cn(
              "flex size-8 items-center justify-center rounded-md border text-sm font-medium tabular-nums transition-all",
              active ? "scale-105 text-white" : "hover:border-primary/50"
            )}
            style={active ? { background: tone, borderColor: tone } : undefined}
          >
            {n}
          </button>
        );
      })}
      <input type="hidden" name={name} value={value ?? ""} />
    </div>
  );
}

export function WellbeingForm({
  date,
  existing,
}: {
  date: string;
  existing: Tables<"wellbeing_logs"> | null;
}) {
  const [mood, setMood] = React.useState<number | null>(existing?.mood ?? null);
  const [energy, setEnergy] = React.useState<number | null>(existing?.energy ?? null);
  const [quality, setQuality] = React.useState<number | null>(
    existing?.sleep_quality ?? null
  );
  const [tags, setTags] = React.useState<string[]>(existing?.tags ?? []);
  const [pending, startTransition] = React.useTransition();

  return (
    <form
      className="flex flex-col gap-4"
      action={(formData) => {
        startTransition(async () => {
          const result = await saveWellbeing(formData);
          if (result?.error) toast.error(result.error);
          else toast.success("Saved");
        });
      }}
    >
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="tags" value={tags.join(",")} />

      <div className="flex flex-col gap-1.5">
        <Label>Mood (1–9)</Label>
        <ScaleButtons name="mood" value={mood} onChange={setMood} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Energy (1–9)</Label>
        <ScaleButtons name="energy" value={energy} onChange={setEnergy} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="wb-sleep">Sleep (hours)</Label>
          <Input
            id="wb-sleep"
            name="sleep_hours"
            type="number"
            step="0.1"
            min={0}
            max={24}
            defaultValue={existing?.sleep_hours ?? ""}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Sleep quality (1–5)</Label>
          <ScaleButtons name="sleep_quality" value={quality} onChange={setQuality} max={5} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>Tags</Label>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_TAGS.map((tag) => {
            const active = tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setTags(active ? tags.filter((t) => t !== tag) : [...tags, tag])
                }
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors",
                  active
                    ? "border-primary bg-primary/15 text-primary"
                    : "text-muted-foreground hover:border-primary/50"
                )}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="wb-note">Note</Label>
        <Textarea
          id="wb-note"
          name="note"
          rows={2}
          defaultValue={existing?.note ?? ""}
          placeholder="Anything worth remembering about today?"
        />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save entry"}
      </Button>
    </form>
  );
}
