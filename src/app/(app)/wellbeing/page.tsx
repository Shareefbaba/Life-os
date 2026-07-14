import { OverlayChart } from "@/components/charts/overlay-chart";
import { TrendChart } from "@/components/charts/trend-chart";
import { YearPixels } from "@/components/charts/year-pixels";
import { WellbeingForm } from "@/components/wellbeing/wellbeing-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addDaysStr, dateRange, formatDay, todayInTz } from "@/lib/dates";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata = { title: "Wellbeing" };

export default async function WellbeingPage() {
  const supabase = await createClient();
  const user = await getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user!.id)
    .single();
  const today = todayInTz(profile?.timezone ?? undefined);
  const yearAgo = addDaysStr(today, -364);
  const days60 = addDaysStr(today, -59);

  const { data: logs } = await supabase
    .from("wellbeing_logs")
    .select("*")
    .gte("date", yearAgo)
    .order("date");

  const all = logs ?? [];
  const todayEntry = all.find((l) => l.date === today) ?? null;
  const recent = all.filter((l) => l.date >= days60);
  const recentDates = dateRange(days60, today);

  const moodPixels = new Map<string, number>();
  const moodText = new Map<string, string>();
  for (const l of all) {
    if (l.mood !== null) {
      moodPixels.set(l.date, (l.mood! - 1) / 8);
      moodText.set(l.date, `mood ${l.mood}/9`);
    }
  }

  const sleepSeries = new Map(
    recent.filter((l) => l.sleep_hours !== null).map((l) => [l.date, Number(l.sleep_hours)])
  );
  const moodSeries = new Map(
    recent.filter((l) => l.mood !== null).map((l) => [l.date, l.mood!])
  );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Wellbeing</h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Today · {formatDay(today)}</CardTitle>
            <CardDescription>Mood, energy, and last night&apos;s sleep</CardDescription>
          </CardHeader>
          <CardContent>
            <WellbeingForm date={today} existing={todayEntry} />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Year in pixels — mood</CardTitle>
              <CardDescription>One colored cell per day, darker = better mood</CardDescription>
            </CardHeader>
            <CardContent>
              <YearPixels
                start={yearAgo}
                end={today}
                values={moodPixels}
                valuesText={moodText}
                emptyLabel="no entry"
                color="var(--chart-2)"
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sleep vs mood — 60 days</CardTitle>
              <CardDescription>
                Both indexed to % of their scale; hover for raw values
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OverlayChart
                dates={recentDates}
                series={[
                  {
                    name: "Sleep",
                    color: "var(--chart-1)",
                    unit: "h",
                    max: 12,
                    values: sleepSeries,
                  },
                  {
                    name: "Mood",
                    color: "var(--chart-2)",
                    unit: "/9",
                    max: 9,
                    values: moodSeries,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Energy — 60 days</CardTitle>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={recentDates.map((date) => ({
                date,
                value: recent.find((l) => l.date === date)?.energy ?? null,
              }))}
              color="var(--chart-3)"
              unit="/9"
              domain={[0, 9]}
              height={200}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sleep — 60 days</CardTitle>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={recentDates.map((date) => ({
                date,
                value: recent.find((l) => l.date === date)?.sleep_hours ?? null,
              }))}
              color="var(--chart-1)"
              unit="h"
              domain={[0, 12]}
              height={200}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
