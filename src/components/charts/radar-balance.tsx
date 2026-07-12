"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from "recharts";

export type BalanceDatum = { domain: string; score: number };

/** Life-balance radar across the six domains, scored 0–100. */
export function RadarBalance({ data, height = 240 }: { data: BalanceDatum[]; height?: number }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis
            dataKey="domain"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <Radar
            dataKey="score"
            stroke="var(--chart-1)"
            strokeWidth={2}
            fill="var(--chart-1)"
            fillOpacity={0.18}
            isAnimationActive={false}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
