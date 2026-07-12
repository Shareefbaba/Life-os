"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartTooltipFrame } from "./chart-tooltip";
import { formatDay } from "@/lib/dates";
import { formatINR } from "@/lib/utils";

export type TrendPoint = { date: string; value: number | null };

/**
 * Single-series area trend with crosshair tooltip. One accent color; the
 * title above the chart names the series, so no legend is needed.
 */
export function TrendChart({
  data,
  color = "var(--chart-1)",
  unit = "",
  height = 220,
  domain,
  valueType,
}: {
  data: TrendPoint[];
  color?: string;
  unit?: string;
  height?: number;
  domain?: [number, number];
  /** Formats the tooltip/axis. If "currency", formats as INR. */
  valueType?: "currency";
}) {
  const gradId = `trend-${color.replace(/[^a-z0-9]/gi, "")}`;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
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
            domain={domain ?? ["auto", "auto"]}
            width={46}
            tickFormatter={
              valueType === "currency"
                ? (v: number) => formatINR(v)
                : (v: number) => String(v)
            }
          />
          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <ChartTooltipFrame
                  label={formatDay(String(label))}
                  rows={[
                    {
                      color,
                      name: unit || "value",
                      value: valueType === "currency"
                        ? formatINR(Number(payload[0].value))
                        : `${payload[0].value}${unit ? ` ${unit}` : ""}`,
                    },
                  ]}
                />
              ) : null
            }
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradId})`}
            connectNulls
            isAnimationActive={false}
            dot={false}
            activeDot={{ r: 4, stroke: "var(--background)", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
