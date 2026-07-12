import { Sparkline } from "@/components/charts/sparkline";
import { Card } from "@/components/ui/card";

/**
 * KPI tile (Tremor-style dashboard block): label, hero value, 30-day
 * sparkline. Every number that changes over time gets one.
 */
export function StatTile({
  label,
  value,
  sub,
  data,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  data: Array<{ value: number | null }>;
  color?: string;
}) {
  return (
    <Card className="gap-2 p-4">
      <p className="text-muted-foreground text-xs">{label}</p>
      <div className="flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tabular-nums tracking-tight">{value}</span>
        {sub && <span className="text-muted-foreground text-xs">{sub}</span>}
      </div>
      <Sparkline data={data} color={color} />
    </Card>
  );
}
