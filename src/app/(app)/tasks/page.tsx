import { Kanban } from "@/components/tasks/kanban";
import { QuickCapture } from "@/components/tasks/quick-capture";
import { TaskFormDialog } from "@/components/tasks/task-form";
import { TaskItem } from "@/components/tasks/task-item";
import { BurndownChart, type BurndownPoint } from "@/components/charts/burndown-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dateRange, quarterOf, todayInTz } from "@/lib/dates";
import { createClient, getUser } from "@/lib/supabase/server";
import type { Tables } from "@/lib/database.types";

export const metadata = { title: "Tasks" };

function buildBurndown(tasks: Tables<"tasks">[], today: string): BurndownPoint[] {
  const q = quarterOf(today);
  const quarterTasks = tasks.filter(
    (t) => t.due_date && t.due_date >= q.start && t.due_date <= q.end
  );
  const total = quarterTasks.length;
  const days = dateRange(q.start, q.end);
  return days.map((date, i) => {
    const ideal = total * (1 - i / Math.max(1, days.length - 1));
    if (date > today) return { date, ideal, remaining: null };
    const remaining = quarterTasks.filter(
      (t) =>
        !(
          t.status === "done" &&
          t.completed_at &&
          t.completed_at.slice(0, 10) <= date
        )
    ).length;
    return { date, ideal, remaining };
  });
}

export default async function TasksPage() {
  const supabase = await createClient();
  const user = await getUser();

  const [{ data: profile }, { data: tasks }, { data: goals }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user!.id).single(),
    supabase
      .from("tasks")
      .select("*")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("goals")
      .select("id, title, level")
      .eq("status", "active")
      .order("created_at"),
  ]);

  const today = todayInTz(profile?.timezone ?? undefined);
  const all = tasks ?? [];

  const todayTasks = all.filter(
    (t) =>
      (t.due_date === today && t.status !== "done") ||
      (t.due_date && t.due_date < today && t.status !== "done") ||
      (t.status === "done" && t.completed_at?.slice(0, 10) === today)
  );
  const overdue = todayTasks.filter((t) => t.due_date && t.due_date < today && t.status !== "done");
  const board = all.filter(
    (t) =>
      t.status !== "done" ||
      (t.completed_at && t.completed_at.slice(0, 10) >= today)
  );
  const q = quarterOf(today);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Tasks</h1>
        <TaskFormDialog goals={goals ?? []} />
      </div>
      <QuickCapture />

      <Tabs defaultValue="today">
        <TabsList>
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="board">Board</TabsTrigger>
          <TabsTrigger value="burndown">Burndown</TabsTrigger>
        </TabsList>

        <TabsContent value="today" className="flex flex-col gap-2">
          {todayTasks.length === 0 && (
            <Card>
              <CardContent className="text-muted-foreground py-6 text-center text-sm">
                Nothing due today. Capture something above ↑
              </CardContent>
            </Card>
          )}
          {overdue.length > 0 && (
            <p className="text-bad text-xs font-medium">
              {overdue.length} overdue task{overdue.length > 1 ? "s" : ""} rolled into today
            </p>
          )}
          {todayTasks.map((task) => (
            <TaskItem key={task.id} task={task} />
          ))}
        </TabsContent>

        <TabsContent value="board">
          <Kanban tasks={board} />
        </TabsContent>

        <TabsContent value="burndown">
          <Card>
            <CardHeader>
              <CardTitle>Q{q.quarter} burndown</CardTitle>
              <CardDescription>
                Open tasks due this quarter vs the ideal pace
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BurndownChart data={buildBurndown(all, today)} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
