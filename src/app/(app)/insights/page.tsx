import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";

import { CorrelationMatrix } from "@/components/charts/correlation-matrix";
import { DowBars, type DowData } from "@/components/charts/dow-bars";
import { ScatterTrend, type SerializedSeries } from "@/components/charts/scatter-trend";
import { YearPixels } from "@/components/charts/year-pixels";
import { addDaysStr, formatDay, todayInTz } from "@/lib/dates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  correlationMatrix,
  dayOfWeekAverages,
  describeCorrelation,
  pairwiseCorrelations,
  type Correlation,
} from "@/lib/correlations";
import { buildDailySeries, labelFor, SERIES_META } from "@/lib/insights-data";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata = { title: "Insights" };

export default async function InsightsPage() {
  const supabase = await createClient();
  const user = await getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user!.id)
    .single();

  // Prefer last night's cached run; fall back to a live compute (cheap for
  // one user) so the page always works even before the cron is set up.
  const { data: cached } = await supabase
    .from("insights")
    .select("payload, computed_at")
    .eq("kind", "correlations")
    .order("computed_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const series = await buildDailySeries(
    supabase,
    user!.id,
    profile?.timezone ?? "Asia/Kolkata"
  );

  const fresh =
    cached && Date.now() - new Date(cached.computed_at).getTime() < 26 * 3600_000;
  const correlations: Correlation[] = fresh
    ? ((cached!.payload as { correlations?: Correlation[] }).correlations ?? [])
    : pairwiseCorrelations(series);

  const positives = correlations.filter((c) => c.r > 0).slice(0, 4);
  const negatives = correlations.filter((c) => c.r < 0).slice(0, 4);

  const { keys, matrix } = correlationMatrix(series);
  const labels = Object.fromEntries(keys.map((k) => [k, labelFor(k)]));

  const serialized: SerializedSeries = Object.fromEntries(
    [...series.entries()].map(([key, s]) => [key, [...s.entries()]])
  );

  const dowData: DowData = Object.fromEntries(
    [...series.entries()].map(([key, s]) => [key, dayOfWeekAverages(s)])
  );

  const enoughData = keys.length >= 2 && correlations.length + matrix.flat().filter((v) => v !== null).length > 0;

  // Year-in-pixels activity overview: blend of habit completion and tasks done
  const today = todayInTz(profile?.timezone ?? undefined);
  const yearAgo = addDaysStr(today, -364);
  const habitSeries = series.get("habit_pct");
  const taskSeries = series.get("tasks_done");
  const activity = new Map<string, number>();
  const activityText = new Map<string, string>();
  const activityDates = new Set([
    ...(habitSeries?.keys() ?? []),
    ...(taskSeries?.keys() ?? []),
  ]);
  for (const date of activityDates) {
    const habitPart = (habitSeries?.get(date) ?? 0) / 100;
    const taskPart = Math.min(1, (taskSeries?.get(date) ?? 0) / 5);
    const activityValue = Math.min(1, 0.5 * habitPart + 0.5 * taskPart);
    activity.set(date, activityValue);
    activityText.set(date, `${Math.round(activityValue * 100)}% active`);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Insights</h1>
        <p className="text-muted-foreground text-sm">
          Pairwise correlations across your daily series (last 120 days,
          minimum 14 shared days). Correlation is not causation — treat these
          as experiments to run, not verdicts.
          {fresh && cached && (
            <> Computed {new Date(cached.computed_at).toISOString().slice(0, 10)}.</>
          )}
        </p>
      </div>

      {!enoughData ? (
        <Card>
          <CardContent className="text-muted-foreground py-8 text-center text-sm">
            Not enough data yet — log mood, habits, and tasks for a couple of
            weeks (or run <code>npm run seed</code>) and this page lights up.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUpIcon className="text-good size-4" /> Strongest positive
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {positives.map((c) => (
                  <p key={`${c.a}-${c.b}`} className="text-sm">
                    {describeCorrelation(c, SERIES_META)}
                  </p>
                ))}
                {positives.length === 0 && (
                  <p className="text-muted-foreground text-sm">
                    Nothing above the noise threshold yet.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingDownIcon className="text-bad size-4" /> Strongest negative
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {negatives.map((c) => (
                  <p key={`${c.a}-${c.b}`} className="text-sm">
                    {describeCorrelation(c, SERIES_META)}
                  </p>
                ))}
                {negatives.length === 0 && (
                  <p className="text-muted-foreground text-sm">
                    Nothing above the noise threshold yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Year in pixels — activity</CardTitle>
              <CardDescription>
                Daily blend of habit completion and tasks shipped
              </CardDescription>
            </CardHeader>
            <CardContent>
              <YearPixels
                start={yearAgo}
                end={today}
                values={activity}
                valuesText={activityText}
                emptyLabel="no activity logged"
                color="var(--chart-1)"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Correlation matrix</CardTitle>
              <CardDescription>
                Pearson r for every pair of tracked series
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CorrelationMatrix keys={keys} labels={labels} matrix={matrix} />
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Explore a pair</CardTitle>
                <CardDescription>Scatter with least-squares trendline</CardDescription>
              </CardHeader>
              <CardContent>
                <ScatterTrend series={serialized} labels={labels} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Day-of-week patterns</CardTitle>
                <CardDescription>Averages by weekday</CardDescription>
              </CardHeader>
              <CardContent>
                <DowBars data={dowData} labels={labels} />
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
