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

export type OverlaySeries = {
  name: string;
  color: string;
  unit: string;
  /** Scale ceiling used to index raw values to 0–100%. */
  max: number;
  values: Map<string, number>;
};

/**
 * Two measures of different scales on ONE axis: both series are indexed to
 * % of their own scale (never a dual axis); the tooltip shows raw values.
 * Used for the sleep-vs-mood overlay.
 */
export function OverlayChart({
  dates,
  series,
  height = 240,
}: {
  dates: string[];
  series: [OverlaySeries, OverlaySeries];
  height?: number;
}) {
  const data = dates.map((date) => {
    const row: Record<string, string | number | null> = { date };
    for (const s of series) {
      const raw = s.values.get(date);
      row[s.name] = raw === undefined ? null : Math.round((raw / s.max) * 100);
      row[`${s.name}__raw`] = raw ?? null;
    }
    return row;
  });

  return (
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
            domain={[0, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={46}
          />
          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <ChartTooltipFrame
                  label={formatDay(String(label))}
                  rows={series
                    .filter((s) => {
                      const raw = payload[0]?.payload?.[`${s.name}__raw`];
                      return raw !== null && raw !== undefined;
                    })
                    .map((s) => ({
                      color: s.color,
                      name: s.name,
                      value: `${payload[0].payload[`${s.name}__raw`]} ${s.unit}`,
                    }))}
                />
              ) : null
            }
          />
          {series.map((s) => (
            <Line
              key={s.name}
              type="monotone"
              dataKey={s.name}
              stroke={s.color}
              strokeWidth={2}
              connectNulls
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 4, stroke: "var(--background)", strokeWidth: 2 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      {/* legend: identity never by color alone */}
      <div className="text-muted-foreground -mt-1 flex justify-center gap-4 text-xs">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: s.color }} />
            {s.name} (% of {s.max} {s.unit})
          </span>
        ))}
      </div>
    </div>
  );
}
