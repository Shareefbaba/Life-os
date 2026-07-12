import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

const EXPORT_TABLES = [
  "profiles",
  "identities",
  "goals",
  "key_results",
  "tasks",
  "habits",
  "habit_logs",
  "wellbeing_logs",
  "accounts",
  "transactions",
  "subscriptions",
  "learning_items",
  "journal_entries",
  "reviews",
  "metrics_daily",
  "reminders",
] as const;

/** Full JSON export of the signed-in user's data (RLS scopes every query). */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const dump: Record<string, unknown> = {
    exported_at: new Date().toISOString(),
    user_id: user.id,
  };
  for (const table of EXPORT_TABLES) {
    const { data, error } = await supabase.from(table).select("*");
    if (error) return NextResponse.json({ error: `${table}: ${error.message}` }, { status: 500 });
    dump[table] = data;
  }

  return new NextResponse(JSON.stringify(dump, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="aurelius-export-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
