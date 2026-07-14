"use client";

import { addDaysStr, dateRange, formatDay, isoDow } from "@/lib/dates";

export type YearPixelsProps = {
  start: string;
  end: string;
  /** date → 0..1 intensity; absent = "no data". */
  values: Map<string, number>;
  color?: string;
  /** Optional string to show when v === undefined */
  emptyLabel?: string;
  /** Pre-formatted string for each date (e.g. "3/5 habits"). Replaces default percent. */
  valuesText?: Map<string, string>;
};

/**
 * Year-in-pixels / GitHub-style grid: ISO weeks as columns, Mon–Sun as rows.
 * Sequential encoding = one hue with an opacity ramp; empty cells muted.
 */
export function YearPixels({
  start,
  end,
  values,
  color = "var(--chart-1)",
  emptyLabel = "no data",
  valuesText,
}: YearPixelsProps) {
  // pad back to Monday so every column is a complete week
  const gridStart = addDaysStr(start, 1 - isoDow(start));
  const days = dateRange(gridStart, end);
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  return (
    <div className="overflow-x-auto pb-1">
      <div className="flex w-max gap-[3px]" role="img" aria-label="Daily activity grid">
        {weeks.map((week) => (
          <div key={week[0]} className="flex flex-col gap-[3px]">
            {week.map((date) => {
              const v = date < start ? undefined : values.get(date);
              return (
                <div
                  key={date}
                  className="size-[11px] rounded-[3px]"
                  title={
                    date < start
                      ? undefined
                      : `${formatDay(date)}: ${
                          v === undefined
                            ? emptyLabel
                            : (valuesText?.get(date) ?? `${Math.round(v * 100)}%`)
                        }`
                  }
                  style={{
                    background: v === undefined ? "var(--muted)" : color,
                    opacity: v === undefined ? 0.55 : 0.25 + 0.75 * Math.min(1, v),
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
