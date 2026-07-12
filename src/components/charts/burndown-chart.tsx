"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartTooltipFrame } from "./chart-tooltip";
import { formatDay } from "@/lib/dates";

export type BurndownPoint = {
  date: string;
  ideal: number;
  remaining: number | null;
};

/** Per-quarter burndown: ideal line vs actual remaining open tasks. */
export function BurndownChart({
  data,
  height = 220,
}: {
  data: BurndownPoint[];
  height?: number;
}) {
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => formatDay(d).slice(5)}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={32}
            />
            <YAxis
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={46}
              allowDecimals={false}
            />
            <Tooltip
              cursor={{ stroke: "var(--border)" }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <ChartTooltipFrame
                    label={formatDay(String(label))}
                    rows={payload.map((p) => ({
                      color: p.name === "remaining" ? "var(--chart-1)" : "var(--muted-foreground)",
                      name: p.name === "remaining" ? "Remaining" : "Ideal",
                      value: `${Math.round(Number(p.value))} tasks`,
                    }))}
                  />
                ) : null
              }
            />
            <Line
              type="monotone"
              dataKey="ideal"
              stroke="var(--muted-foreground)"
              strokeWidth={1.5}
              strokeDasharray="5 4"
              isAnimationActive={false}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="remaining"
              stroke="var(--chart-1)"
              strokeWidth={2}
              connectNulls
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 4, stroke: "var(--background)", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="text-muted-foreground flex justify-center gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded" style={{ background: "var(--chart-1)" }} />
          Remaining
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded border-t border-dashed" style={{ borderColor: "var(--muted-foreground)" }} />
          Ideal
        </span>
      </div>
    </div>
  );
}
