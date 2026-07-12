import Form from "next/form";
import { SearchIcon } from "lucide-react";

import { JournalEditor } from "@/components/journal/journal-editor";
import { JournalEntryCard } from "@/components/journal/journal-entry";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDay, todayInTz } from "@/lib/dates";
import { createClient, getUser } from "@/lib/supabase/server";

export const metadata = { title: "Journal" };

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const user = await getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user!.id)
    .single();
  const today = todayInTz(profile?.timezone ?? undefined);
  const monthDay = today.slice(5); // MM-DD for "on this day"

  let query = supabase
    .from("journal_entries")
    .select("*")
    .order("date", { ascending: false })
    .limit(30);
  if (q) query = query.textSearch("search", q, { type: "websearch" });
  const { data: entries } = await query;

  // "On this day" in previous years/months
  const { data: history } = await supabase
    .from("journal_entries")
    .select("*")
    .lt("date", today.slice(0, 8) + "01")
    .like("date", `%-${monthDay}`)
    .order("date", { ascending: false })
    .limit(3);

  // link moods for display
  const moodRefs = [...(entries ?? []), ...(history ?? [])]
    .map((e) => e.mood_ref)
    .filter((id): id is string => id !== null);
  const { data: moods } = moodRefs.length
    ? await supabase.from("wellbeing_logs").select("id, mood").in("id", moodRefs)
    : { data: [] };
  const moodById = new Map((moods ?? []).map((m) => [m.id, m.mood]));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Journal</h1>
        <Form action="/journal" className="relative">
          <SearchIcon className="text-muted-foreground absolute left-2.5 top-2.5 size-4" />
          <Input
            name="q"
            defaultValue={q ?? ""}
            placeholder="Search entries…"
            className="w-48 pl-8 sm:w-64"
            aria-label="Search journal"
          />
        </Form>
      </div>

      {!q && (
        <Card>
          <CardHeader>
            <CardTitle>Today · {formatDay(today)}</CardTitle>
            <CardDescription>A few honest lines beat a perfect essay.</CardDescription>
          </CardHeader>
          <CardContent>
            <JournalEditor date={today} />
          </CardContent>
        </Card>
      )}

      {(history ?? []).length > 0 && !q && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">On this day</h2>
          {history!.map((entry) => (
            <JournalEntryCard
              key={entry.id}
              id={entry.id}
              date={entry.date}
              body={entry.body_md}
              mood={entry.mood_ref ? (moodById.get(entry.mood_ref) ?? null) : null}
            />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">
          {q ? `Results for “${q}”` : "Recent entries"}
        </h2>
        {(entries ?? []).map((entry) => (
          <JournalEntryCard
            key={entry.id}
            id={entry.id}
            date={entry.date}
            body={entry.body_md}
            mood={entry.mood_ref ? (moodById.get(entry.mood_ref) ?? null) : null}
          />
        ))}
        {(entries ?? []).length === 0 && (
          <Card>
            <CardContent className="text-muted-foreground py-6 text-center text-sm">
              {q ? "No entries match." : "No entries yet — write the first one above."}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
