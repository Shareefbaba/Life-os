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

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown): string => {
    const s =
      value === null || value === undefined
        ? ""
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [
    headers.join(","),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(",")),
  ].join("\n");
}

/**
 * Data export, RLS-scoped to the signed-in user.
 *   GET /settings/export                      → full JSON dump
 *   GET /settings/export?format=csv&table=X   → one table as CSV
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  if (searchParams.get("format") === "csv") {
    const table = searchParams.get("table") as (typeof EXPORT_TABLES)[number] | null;
    if (!table || !EXPORT_TABLES.includes(table)) {
      return NextResponse.json(
        { error: `table must be one of: ${EXPORT_TABLES.join(", ")}` },
        { status: 400 }
      );
    }
    const { data, error } = await supabase.from(table).select("*");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return new NextResponse(toCsv((data ?? []) as Array<Record<string, unknown>>), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="aurelius-${table}-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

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
