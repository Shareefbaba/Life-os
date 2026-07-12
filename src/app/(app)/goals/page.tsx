import { GoalTimeline, type TimelineGoal } from "@/components/charts/goal-timeline";
import { GoalFormDialog, IdentityForm } from "@/components/goals/goal-form";
import { GoalTree, type GoalNode } from "@/components/goals/goal-tree";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { todayInTz } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export const metadata = { title: "Goals" };

function buildTree(
  goals: Tables<"goals">[],
  keyResults: Tables<"key_results">[]
): GoalNode[] {
  const byId = new Map<string, GoalNode>(
    goals.map((g) => [g.id, { ...g, children: [], keyResults: [] }])
  );
  for (const kr of keyResults) byId.get(kr.goal_id)?.keyResults.push(kr);
  const roots: GoalNode[] = [];
  for (const node of byId.values()) {
    const parent = node.parent_goal_id ? byId.get(node.parent_goal_id) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  const levelRank = { year: 0, quarter: 1, month: 2, week: 3 } as Record<string, number>;
  const sortRec = (nodes: GoalNode[]) => {
    nodes.sort((a, b) => levelRank[a.level] - levelRank[b.level] || a.title.localeCompare(b.title));
    nodes.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

export default async function GoalsPage() {
  const supabase = await createClient();
  const [{ data: goals }, { data: keyResults }, { data: identities }] =
    await Promise.all([
      supabase.from("goals").select("*").neq("status", "dropped"),
      supabase.from("key_results").select("*").order("created_at"),
      supabase.from("identities").select("*").order("created_at"),
    ]);

  const tree = buildTree(goals ?? [], keyResults ?? []);
  const today = todayInTz();
  const year = today.slice(0, 4);

  const timelineGoals: TimelineGoal[] = (goals ?? [])
    .filter((g) => g.target_date && g.status !== "dropped")
    .map((g) => ({
      id: g.id,
      title: g.title,
      level: g.level,
      start: g.created_at.slice(0, 10),
      end: g.target_date!,
      progress: g.progress,
      status: g.status,
    }))
    .sort((a, b) => a.end.localeCompare(b.end));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Goals</h1>
        <GoalFormDialog
          parents={(goals ?? []).map((g) => ({ id: g.id, title: g.title, level: g.level }))}
          identities={(identities ?? []).map((i) => ({ id: i.id, statement: i.statement }))}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Identities</CardTitle>
          <CardDescription>
            The cascade starts with who you&apos;re becoming — goals serve identities.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {(identities ?? []).map((i) => (
              <Badge
                key={i.id}
                variant={
                  i.status === "integrated"
                    ? "good"
                    : i.status === "developing"
                      ? "secondary"
                      : "outline"
                }
              >
                {i.statement} · {i.status}
              </Badge>
            ))}
            {(identities ?? []).length === 0 && (
              <p className="text-muted-foreground text-sm">No identities yet.</p>
            )}
          </div>
          <IdentityForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{year} timeline</CardTitle>
          <CardDescription>Every goal with a target date; fill = progress</CardDescription>
        </CardHeader>
        <CardContent>
          {timelineGoals.length > 0 ? (
            <GoalTimeline
              goals={timelineGoals}
              rangeStart={`${year}-01-01`}
              rangeEnd={`${year}-12-31`}
            />
          ) : (
            <p className="text-muted-foreground text-sm">
              Add target dates to goals to see them on the timeline.
            </p>
          )}
        </CardContent>
      </Card>

      <div>
        <h2 className="mb-2 text-sm font-semibold">Cascade</h2>
        {tree.length > 0 ? (
          <GoalTree nodes={tree} />
        ) : (
          <Card>
            <CardContent className="text-muted-foreground py-6 text-center text-sm">
              No goals yet — start with a year goal, then break it down.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
