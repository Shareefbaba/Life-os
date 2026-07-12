"use client";

import { ResponsiveCalendar } from "@nivo/calendar";

/**
 * GitHub-style calendar heatmap (Nivo — the brief pins Nivo for calendar +
 * Sankey only). Sequential: one hue, light→dark.
 */
export function CalendarHeatmap({
  data,
  from,
  to,
  color = "#7c79eb",
  height = 160,
}: {
  data: Array<{ day: string; value: number }>;
  from: string;
  to: string;
  /** Concrete hex (Nivo mixes colors internally, so no CSS vars here). */
  color?: string;
  height?: number;
}) {
  const ramp = [0.25, 0.45, 0.65, 0.85, 1].map(
    (a) =>
      `color-mix(in oklab, ${color} ${Math.round(a * 100)}%, transparent)`
  );
  return (
    <div style={{ height }} className="min-w-0">
      <ResponsiveCalendar
        data={data}
        from={from}
        to={to}
        emptyColor="var(--muted)"
        colors={ramp}
        margin={{ top: 24, right: 0, bottom: 0, left: 20 }}
        monthBorderColor="var(--background)"
        monthBorderWidth={2}
        dayBorderWidth={2}
        dayBorderColor="var(--background)"
        theme={{
          text: { fill: "var(--muted-foreground)", fontSize: 11 },
          tooltip: {
            container: {
              background: "var(--popover)",
              color: "var(--popover-foreground)",
              fontSize: 12,
              borderRadius: 8,
              border: "1px solid var(--border)",
            },
          },
        }}
      />
    </div>
  );
}
