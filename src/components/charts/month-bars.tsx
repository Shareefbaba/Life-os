"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartTooltipFrame } from "./chart-tooltip";
import { formatINR } from "@/lib/utils";

export type MonthBarDatum = { month: string; income: number; spend: number };

/** Month-over-month income vs spend (2px surface gap between bars). */
export function MonthBars({ data, height = 220 }: { data: MonthBarDatum[]; height?: number }) {
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 4 }} barGap={2}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="month"
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={40}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.4 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <ChartTooltipFrame
                    label={String(label)}
                    rows={payload.map((p) => ({
                      color: p.name === "income" ? "var(--chart-2)" : "var(--chart-1)",
                      name: p.name === "income" ? "Income" : "Spend",
                      value: formatINR(Number(p.value)),
                    }))}
                  />
                ) : null
              }
            />
            <Bar dataKey="income" fill="var(--chart-2)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="spend" fill="var(--chart-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="text-muted-foreground flex justify-center gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: "var(--chart-2)" }} />
          Income
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: "var(--chart-1)" }} />
          Spend
        </span>
      </div>
    </div>
  );
}
