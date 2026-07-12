"use client";

import { Area, AreaChart, ResponsiveContainer } from "recharts";

/**
 * Tiny inline trend for "every number that changes over time". No axes, no
 * grid, no tooltip — the paired stat carries the value; this carries shape.
 */
export function Sparkline({
  data,
  color = "var(--chart-1)",
  height = 32,
}: {
  data: Array<{ value: number | null }>;
  color?: string;
  height?: number;
}) {
  return (
    <div style={{ height }} aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.25} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.5}
            fill="url(#spark-fill)"
            connectNulls
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
