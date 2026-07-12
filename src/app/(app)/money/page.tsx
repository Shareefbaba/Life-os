import { DonutChart, type DonutDatum } from "@/components/charts/donut-chart";
import { MonthBars, type MonthBarDatum } from "@/components/charts/month-bars";
import { SankeyChart, type SankeyData } from "@/components/charts/sankey-chart";
import { TrendChart } from "@/components/charts/trend-chart";
import { QuickAddTransaction } from "@/components/money/quick-add";
import { SubscriptionsList } from "@/components/money/subscriptions-list";
import { TransactionsList } from "@/components/money/transactions-list";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addDaysStr, monthStartStr, todayInTz } from "@/lib/dates";
import { createClient, getUser } from "@/lib/supabase/server";
import { formatINR } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

export const metadata = { title: "Money" };

type Txn = Tables<"transactions">;

function buildSankey(txns: Txn[]): SankeyData {
  const out = txns.filter((t) => t.direction === "out");
  const income = txns
    .filter((t) => t.direction === "in")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const byBucket = new Map<string, number>();
  const byBucketCategory = new Map<string, Map<string, number>>();
  for (const t of out) {
    byBucket.set(t.bucket, (byBucket.get(t.bucket) ?? 0) + Number(t.amount));
    const cats = byBucketCategory.get(t.bucket) ?? new Map<string, number>();
    cats.set(t.category, (cats.get(t.category) ?? 0) + Number(t.amount));
    byBucketCategory.set(t.bucket, cats);
  }

  const nodes = new Set<string>();
  const links: SankeyData["links"] = [];
  const totalOut = [...byBucket.values()].reduce((a, b) => a + b, 0);
  if (totalOut === 0) return { nodes: [], links: [] };

  nodes.add("Income");
  for (const [bucket, amount] of byBucket) {
    nodes.add(bucket);
    links.push({ source: "Income", target: bucket, value: Math.round(amount) });
    const cats = [...(byBucketCategory.get(bucket) ?? new Map())].sort((a, b) => b[1] - a[1]);
    const top = cats.slice(0, 4);
    const rest = cats.slice(4).reduce((sum, [, v]) => sum + v, 0);
    for (const [category, value] of top) {
      // bucket-qualified id so the same category under two buckets stays a DAG
      const id = category === bucket ? `${category} (cat)` : category;
      nodes.add(id);
      links.push({ source: bucket, target: id, value: Math.round(value) });
    }
    if (rest > 0) {
      nodes.add(`other (${bucket})`);
      links.push({ source: bucket, target: `other (${bucket})`, value: Math.round(rest) });
    }
  }
  if (income > totalOut) {
    nodes.add("unallocated");
    links.push({ source: "Income", target: "unallocated", value: Math.round(income - totalOut) });
  }

  return { nodes: [...nodes].map((id) => ({ id })), links };
}

export default async function MoneyPage() {
  const supabase = await createClient();
  const user = await getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user!.id)
    .single();
  const today = todayInTz(profile?.timezone ?? undefined);
  const monthStart = monthStartStr(today);
  const sixMonthsAgo = monthStartStr(addDaysStr(monthStart, -150));

  const [{ data: accounts }, { data: transactions }, { data: subscriptions }] =
    await Promise.all([
      supabase.from("accounts").select("*").order("created_at"),
      supabase
        .from("transactions")
        .select("*")
        .gte("occurred_on", sixMonthsAgo)
        .order("occurred_on", { ascending: false })
        .limit(2000),
      supabase.from("subscriptions").select("*").order("next_due"),
    ]);

  const txns = transactions ?? [];
  const monthTxns = txns.filter((t) => t.occurred_on >= monthStart);
  const monthIncome = monthTxns
    .filter((t) => t.direction === "in")
    .reduce((s, t) => s + Number(t.amount), 0);
  const monthSpend = monthTxns
    .filter((t) => t.direction === "out")
    .reduce((s, t) => s + Number(t.amount), 0);
  const savingsRate = monthIncome > 0 ? Math.round(((monthIncome - monthSpend) / monthIncome) * 100) : null;
  const netWorth = (accounts ?? []).reduce((s, a) => s + Number(a.balance), 0);

  // donut: top categories this month
  const byCategory = new Map<string, number>();
  for (const t of monthTxns.filter((t) => t.direction === "out")) {
    byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + Number(t.amount));
  }
  const sortedCats = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const donut: DonutDatum[] = sortedCats.slice(0, 4).map(([name, value]) => ({ name, value }));
  const otherSum = sortedCats.slice(4).reduce((s, [, v]) => s + v, 0);
  if (otherSum > 0) donut.push({ name: "other", value: otherSum });

  // month-over-month
  const months: MonthBarDatum[] = [];
  for (let i = 5; i >= 0; i--) {
    const start = monthStartStr(addDaysStr(monthStart, -30 * i + 1));
    const label = start.slice(0, 7);
    const inMonth = txns.filter((t) => t.occurred_on.slice(0, 7) === label);
    months.push({
      month: label.slice(2),
      income: Math.round(
        inMonth.filter((t) => t.direction === "in").reduce((s, t) => s + Number(t.amount), 0)
      ),
      spend: Math.round(
        inMonth.filter((t) => t.direction === "out").reduce((s, t) => s + Number(t.amount), 0)
      ),
    });
  }

  // net worth line: anchored at today's balances, walked backwards weekly
  const netWorthSeries: Array<{ date: string; value: number }> = [];
  for (let w = 12; w >= 0; w--) {
    const date = addDaysStr(today, -7 * w);
    const deltaAfter = txns
      .filter((t) => t.occurred_on > date)
      .reduce((s, t) => s + (t.direction === "in" ? 1 : -1) * Number(t.amount), 0);
    netWorthSeries.push({ date, value: Math.round(netWorth - deltaAfter) });
  }

  const spendSpark = Array.from({ length: 30 }, (_, i) => {
    const date = addDaysStr(today, -(29 - i));
    return {
      value: txns
        .filter((t) => t.occurred_on === date && t.direction === "out")
        .reduce((s, t) => s + Number(t.amount), 0),
    };
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Money</h1>

      <Card>
        <CardContent>
          <QuickAddTransaction
            accounts={(accounts ?? []).map((a) => ({ id: a.id, name: a.name }))}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          label="Income (month)"
          value={formatINR(monthIncome)}
          data={spendSpark.map(() => ({ value: null }))}
          color="var(--chart-2)"
        />
        <StatTile
          label="Spend (month)"
          value={formatINR(monthSpend)}
          data={spendSpark}
          color="var(--chart-1)"
        />
        <StatTile
          label="Savings rate"
          value={savingsRate === null ? "—" : `${savingsRate}%`}
          sub="of income"
          data={spendSpark.map(() => ({ value: null }))}
          color="var(--chart-2)"
        />
        <StatTile
          label="Net worth"
          value={formatINR(netWorth)}
          data={netWorthSeries.map((p) => ({ value: p.value }))}
          color="var(--chart-5)"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Money flow — this month</CardTitle>
            <CardDescription>Income → buckets → categories</CardDescription>
          </CardHeader>
          <CardContent>
            <SankeyChart data={buildSankey(monthTxns)} />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Category split — this month</CardTitle>
            </CardHeader>
            <CardContent>
              <DonutChart data={donut} height={180} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Income vs spend — 6 months</CardTitle>
            </CardHeader>
            <CardContent>
              <MonthBars data={months} height={170} />
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Net worth — 12 weeks</CardTitle>
            <CardDescription>
              Account balances walked back through transactions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={netWorthSeries}
              color="var(--chart-5)"
              height={200}
              formatValue={(v) => formatINR(v)}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Subscriptions & renewals</CardTitle>
            <CardDescription>
              {formatINR(
                (subscriptions ?? [])
                  .filter((s) => s.cadence === "monthly")
                  .reduce((sum, s) => sum + Number(s.amount), 0)
              )}{" "}
              / month recurring
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SubscriptionsList subscriptions={subscriptions ?? []} today={today} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <TransactionsList transactions={txns.slice(0, 25)} />
        </CardContent>
      </Card>
    </div>
  );
}
