import { LearningFormDialog } from "@/components/learning/learning-form";
import { LearningItemCard } from "@/components/learning/learning-item";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Learning" };

const ORDER = { in_progress: 0, backlog: 1, done: 2, abandoned: 3 } as Record<string, number>;

export default async function LearningPage() {
  const supabase = await createClient();
  const [{ data: items }, { data: goals }] = await Promise.all([
    supabase.from("learning_items").select("*").order("updated_at", { ascending: false }),
    supabase.from("goals").select("id, title").eq("status", "active"),
  ]);

  const goalTitle = new Map((goals ?? []).map((g) => [g.id, g.title]));
  const sorted = [...(items ?? [])].sort(
    (a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9)
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Learning</h1>
        <LearningFormDialog goals={goals ?? []} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {sorted.map((item) => (
          <LearningItemCard
            key={item.id}
            item={item}
            goalTitle={item.goal_id ? (goalTitle.get(item.goal_id) ?? null) : null}
          />
        ))}
        {sorted.length === 0 && (
          <Card className="lg:col-span-2">
            <CardContent className="text-muted-foreground py-8 text-center text-sm">
              Nothing logged yet — add a book, course, article, or podcast.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
