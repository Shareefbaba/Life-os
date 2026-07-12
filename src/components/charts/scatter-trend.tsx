"use client";

import * as React from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartTooltipFrame } from "./chart-tooltip";
import { linearRegression, pearson } from "@/lib/correlations";
import { formatDay } from "@/lib/dates";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SerializedSeries = Record<string, Array<[string, number]>>;

/**
 * Scatter + least-squares trendline with X/Y pickers. Points are the shared
 * days of the two chosen series.
 */
export function ScatterTrend({
  series,
  labels,
  defaultX = "sleep_hours",
  defaultY = "mood",
}: {
  series: SerializedSeries;
  labels: Record<string, string>;
  defaultX?: string;
  defaultY?: string;
}) {
  const keys = Object.keys(series).sort();
  const [xKey, setXKey] = React.useState(keys.includes(defaultX) ? defaultX : keys[0]);
  const [yKey, setYKey] = React.useState(keys.includes(defaultY) ? defaultY : keys[1] ?? keys[0]);

  const points = React.useMemo(() => {
    const xMap = new Map(series[xKey] ?? []);
    const out: Array<{ x: number; y: number; date: string }> = [];
    for (const [date, y] of series[yKey] ?? []) {
      const x = xMap.get(date);
      if (x !== undefined) out.push({ x, y, date });
    }
    return out.sort((a, b) => a.x - b.x);
  }, [series, xKey, yKey]);

  const fit = React.useMemo(
    () => linearRegression(points.map((p) => p.x), points.map((p) => p.y)),
    [points]
  );
  const r = React.useMemo(
    () => pearson(points.map((p) => p.x), points.map((p) => p.y)),
    [points]
  );

  const trendData = React.useMemo(() => {
    if (!fit || points.length < 2) return [];
    const xs = points.map((p) => p.x);
    const min = Math.min(...xs);
    const max = Math.max(...xs);
    return [
      { x: min, trend: fit.intercept + fit.slope * min },
      { x: max, trend: fit.intercept + fit.slope * max },
    ];
  }, [fit, points]);

  const data = React.useMemo(
    () =>
      [...points.map((p) => ({ ...p, trend: null as number | null })), ...trendData].sort(
        (a, b) => a.x - b.x
      ),
    [points, trendData]
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Select value={xKey} onValueChange={setXKey}>
          <SelectTrigger className="h-8 w-40 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {keys.map((k) => (
              <SelectItem key={k} value={k}>
                {labels[k] ?? k}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-muted-foreground text-xs">vs</span>
        <Select value={yKey} onValueChange={setYKey}>
          <SelectTrigger className="h-8 w-40 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {keys.map((k) => (
              <SelectItem key={k} value={k}>
                {labels[k] ?? k}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {r !== null && points.length >= 5 && (
          <span className="text-muted-foreground ml-auto text-xs tabular-nums">
            r = {r.toFixed(2)} · {points.length} days
          </span>
        )}
      </div>

      <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -18 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
            <XAxis
              dataKey="x"
              type="number"
              domain={["auto", "auto"]}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              label={{
                value: labels[xKey] ?? xKey,
                position: "insideBottom",
                offset: -2,
                fill: "var(--muted-foreground)",
                fontSize: 11,
              }}
            />
            <YAxis
              dataKey="y"
              type="number"
              domain={["auto", "auto"]}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={46}
            />
            <Tooltip
              cursor={{ stroke: "var(--border)" }}
              content={({ active, payload }) => {
                const point = payload?.find((p) => p.dataKey === "y")?.payload as
                  | { x: number; y: number; date?: string }
                  | undefined;
                return active && point?.date ? (
                  <ChartTooltipFrame
                    label={formatDay(point.date)}
                    rows={[
                      { color: "var(--chart-1)", name: labels[xKey] ?? xKey, value: point.x },
                      { color: "var(--chart-1)", name: labels[yKey] ?? yKey, value: point.y },
                    ]}
                  />
                ) : null;
              }}
            />
            <Scatter dataKey="y" fill="var(--chart-1)" isAnimationActive={false} />
            <Line
              dataKey="trend"
              stroke="var(--muted-foreground)"
              strokeWidth={1.5}
              strokeDasharray="5 4"
              dot={false}
              connectNulls
              isAnimationActive={false}
              legendType="none"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
