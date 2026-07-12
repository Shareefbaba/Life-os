"use client";

import * as React from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const DOW_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type DowData = Record<
  string,
  Array<{ dow: number; avg: number | null; n: number }>
>;

/** Day-of-week averages with a series picker. */
export function DowBars({
  data,
  labels,
  defaultKey = "mood",
}: {
  data: DowData;
  labels: Record<string, string>;
  defaultKey?: string;
}) {
  const keys = Object.keys(data).sort();
  const [key, setKey] = React.useState(keys.includes(defaultKey) ? defaultKey : keys[0]);

  const rows = (data[key] ?? []).map((row) => ({
    day: DOW_LABELS[row.dow - 1],
    avg: row.avg,
    n: row.n,
  }));

  return (
    <div className="flex flex-col gap-3">
      <Select value={key} onValueChange={setKey}>
        <SelectTrigger className="h-8 w-44 self-start text-xs">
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
      <div style={{ height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={46}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.4 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <ChartTooltipFrame
                    label={`${label} (${payload[0].payload.n} days)`}
                    rows={[
                      {
                        color: "var(--chart-1)",
                        name: labels[key] ?? key,
                        value: payload[0].value === null ? "—" : Number(payload[0].value),
                      },
                    ]}
                  />
                ) : null
              }
            />
            <Bar
              dataKey="avg"
              fill="var(--chart-1)"
              radius={[4, 4, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
