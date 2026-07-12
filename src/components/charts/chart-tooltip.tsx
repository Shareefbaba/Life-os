"use client";

import * as React from "react";

/** Shared tooltip chrome so every chart's hover layer looks identical. */
export function ChartTooltipFrame({
  label,
  rows,
}: {
  label?: React.ReactNode;
  rows: Array<{ color?: string; name: string; value: React.ReactNode }>;
}) {
  return (
    <div className="bg-popover text-popover-foreground rounded-md border px-3 py-2 text-xs shadow-md">
      {label && <div className="text-muted-foreground mb-1">{label}</div>}
      <div className="flex flex-col gap-0.5">
        {rows.map((row) => (
          <div key={row.name} className="flex items-center gap-2">
            {row.color && (
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: row.color }}
              />
            )}
            <span className="text-muted-foreground">{row.name}</span>
            <span className="ml-auto font-medium tabular-nums">{row.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
