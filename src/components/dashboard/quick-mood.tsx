"use client";

import * as React from "react";
import { toast } from "sonner";

import { saveWellbeing } from "@/app/(app)/wellbeing/actions";
import { cn } from "@/lib/utils";

/** One-tap mood + energy entry for the dashboard. */
export function QuickMood({
  mood,
  energy,
}: {
  mood: number | null;
  energy: number | null;
}) {
  const [pending, startTransition] = React.useTransition();

  const save = (field: "mood" | "energy", value: number) => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set(field, String(value));
      const result = await saveWellbeing(formData);
      if (result?.error) toast.error(result.error);
    });
  };

  const row = (label: string, field: "mood" | "energy", current: number | null) => (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground w-12 text-xs">{label}</span>
      <div className="flex gap-1" role="radiogroup" aria-label={label}>
        {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={current === n}
            disabled={pending}
            onClick={() => save(field, n)}
            className={cn(
              "flex size-6 items-center justify-center rounded text-[11px] font-medium tabular-nums transition-colors sm:size-7",
              current === n
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      {row("Mood", "mood", mood)}
      {row("Energy", "energy", energy)}
    </div>
  );
}
