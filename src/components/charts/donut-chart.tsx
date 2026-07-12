"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { ChartTooltipFrame } from "./chart-tooltip";
import { formatINR } from "@/lib/utils";

export type DonutDatum = { name: string; value: number };

const COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

/**
 * Category split donut. Categories beyond the top 4 are folded into "Other"
 * upstream (hues are assigned in fixed order, never cycled). Legend below —
 * identity is never color-alone.
 */
export function DonutChart({ data, height = 220 }: { data: DonutDatum[]; height?: number }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <ChartTooltipFrame
                    rows={[
                      {
                        color: payload[0].payload.fill,
                        name: String(payload[0].name),
                        value: `${formatINR(Number(payload[0].value))} · ${Math.round(
                          (Number(payload[0].value) / total) * 100
                        )}%`,
                      },
                    ]}
                  />
                ) : null
              }
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="90%"
              paddingAngle={2}
              stroke="var(--background)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="text-muted-foreground flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        {data.map((entry, i) => (
          <span key={entry.name} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
            {entry.name}
          </span>
        ))}
      </div>
    </div>
  );
}
