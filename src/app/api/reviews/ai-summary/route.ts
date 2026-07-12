import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import type { Json, Tables } from "@/lib/database.types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Generates the AI review summary for a period: a short narrative plus
 * exactly three concrete recommendations, grounded in that period's data.
 * Each higher-level review also reads the completed reviews one level below.
 *
 * Model: the brief pins "the current most-capable model" → claude-fable-5,
 * with a server-side fallback to claude-opus-4-8 for the rare safety-classifier
 * refusal (Fable can decline with stop_reason "refusal"; the fallback keeps
 * summaries flowing). Override with AURELIUS_AI_MODEL if desired.
 */
const MODEL = process.env.AURELIUS_AI_MODEL ?? "claude-fable-5";
const FALLBACK_MODEL = "claude-opus-4-8";

const bodySchema = z.object({
  level: z.enum(["weekly", "monthly", "quarterly", "annual"]),
  period_start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  period_end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const LOWER_LEVEL: Record<string, string> = {
  weekly: "daily",
  monthly: "weekly",
  quarterly: "monthly",
  annual: "quarterly",
};

function avg(values: number[]): number | null {
  return values.length
    ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
    : null;
}

export async function POST(request: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY is not configured (see .env.example)" },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
  const { level, period_start, period_end } = body;

  // ---- gather the period's data (all RLS-scoped to this user) ---------------
  const [tasks, habits, habitLogs, wellbeing, txns, learning, journal, lowerReviews, goals] =
    await Promise.all([
      supabase.from("tasks").select("status, due_date, completed_at, title")
        .gte("due_date", period_start).lte("due_date", period_end),
      supabase.from("habits").select("id, name, cadence, target_count").eq("archived", false),
      supabase.from("habit_logs").select("habit_id, date, count")
        .gte("date", period_start).lte("date", period_end),
      supabase.from("wellbeing_logs").select("date, mood, energy, sleep_hours, tags")
        .gte("date", period_start).lte("date", period_end),
      supabase.from("transactions").select("amount, direction, category")
        .gte("occurred_on", period_start).lte("occurred_on", period_end),
      supabase.from("learning_items").select("title, type, status, progress")
        .neq("status", "backlog"),
      supabase.from("journal_entries").select("date, body_md")
        .gte("date", period_start).lte("date", period_end)
        .order("date").limit(20),
      supabase.from("reviews").select("*")
        .eq("level", LOWER_LEVEL[level])
        .gte("period_start", period_start).lte("period_end", period_end)
        .order("period_start"),
      supabase.from("goals").select("title, level, progress, status, domain")
        .eq("status", "active"),
    ]);

  const taskRows = tasks.data ?? [];
  const doneTasks = taskRows.filter((t) => t.status === "done").length;
  const dailyHabits = (habits.data ?? []).filter((h) => h.cadence === "daily");
  const habitDone = (habitLogs.data ?? []).filter((l) => {
    const h = dailyHabits.find((dh) => dh.id === l.habit_id);
    return h && l.count >= h.target_count;
  }).length;
  const wb = wellbeing.data ?? [];
  const income = (txns.data ?? [])
    .filter((t) => t.direction === "in")
    .reduce((s, t) => s + Number(t.amount), 0);
  const spend = (txns.data ?? [])
    .filter((t) => t.direction === "out")
    .reduce((s, t) => s + Number(t.amount), 0);

  const facts = {
    period: { level, start: period_start, end: period_end },
    tasks: { completed: doneTasks, total: taskRows.length },
    habits: {
      daily_habit_count: dailyHabits.length,
      completions: habitDone,
      names: dailyHabits.map((h) => h.name),
    },
    wellbeing: {
      entries: wb.length,
      avg_mood: avg(wb.map((w) => w.mood).filter((m): m is number => m !== null)),
      avg_energy: avg(wb.map((w) => w.energy).filter((e): e is number => e !== null)),
      avg_sleep_hours: avg(
        wb.map((w) => w.sleep_hours).filter((s): s is number => s !== null).map(Number)
      ),
      frequent_tags: [...new Set(wb.flatMap((w) => w.tags))].slice(0, 8),
    },
    money: { income_inr: Math.round(income), spend_inr: Math.round(spend) },
    active_goals: (goals.data ?? []).map((g) => ({
      title: g.title,
      level: g.level,
      domain: g.domain,
      progress: Math.round(g.progress),
    })),
    learning_in_progress: (learning.data ?? []).map((l) => ({
      title: l.title,
      status: l.status,
      progress: l.progress,
    })),
    journal_excerpts: (journal.data ?? []).map((j) => ({
      date: j.date,
      text: j.body_md.slice(0, 400),
    })),
    lower_level_reviews: (lowerReviews.data ?? []).map((r) => ({
      period_start: r.period_start,
      capture: r.capture,
      review: r.review,
      plan: r.plan,
      ai_summary: r.ai_summary?.slice(0, 1500) ?? null,
    })),
  };

  const anthropic = new Anthropic();

  let response: Anthropic.Beta.BetaMessage;
  try {
    response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 4096, // summaries are deliberately short-form
      betas: ["server-side-fallback-2026-06-01"],
      fallbacks: [{ model: FALLBACK_MODEL }],
      system: [
        "You are the review copilot inside Aurelius, a personal Life OS.",
        "Write for the owner of the data, in second person, honest but kind — a",
        "sharp friend, not a corporate coach. Ground every claim in the supplied",
        "data; never invent numbers. Money amounts are ₹ INR.",
        "",
        "Output format (markdown):",
        "1. A narrative of the period (2–4 short paragraphs): what actually",
        "   happened across execution, habits, wellbeing, money, and learning;",
        "   call out one pattern or tension the data shows.",
        "2. A heading '### Three recommendations' followed by EXACTLY three",
        "   numbered, concrete, do-able-next-period recommendations, each tied",
        "   to something specific in the data.",
      ].join("\n"),
      messages: [
        {
          role: "user",
          content: `Write the ${level} review summary for ${period_start} → ${period_end}. Period data:\n\n${JSON.stringify(facts, null, 2)}`,
        },
      ],
    });
  } catch (err) {
    const message =
      err instanceof Anthropic.APIError ? `${err.status}: ${err.message}` : String(err);
    return NextResponse.json({ error: `Anthropic API error — ${message}` }, { status: 502 });
  }

  if (response.stop_reason === "refusal") {
    return NextResponse.json(
      { error: "The model declined to generate this summary." },
      { status: 502 }
    );
  }

  const summary = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  if (!summary) {
    return NextResponse.json({ error: "Empty response from model" }, { status: 502 });
  }

  // ---- store on the review row (upsert so an unsaved period still works) ----
  const { data: existing } = await supabase
    .from("reviews")
    .select("id")
    .eq("level", level)
    .eq("period_start", period_start)
    .maybeSingle();

  const { error: saveError } = existing
    ? await supabase.from("reviews").update({ ai_summary: summary }).eq("id", existing.id)
    : await supabase.from("reviews").insert({
        user_id: user.id,
        level,
        period_start,
        period_end,
        ai_summary: summary,
        capture: {} as Json,
      } satisfies Partial<Tables<"reviews">> & {
        user_id: string;
        level: string;
        period_start: string;
        period_end: string;
      });
  if (saveError) {
    return NextResponse.json({ error: saveError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, summary, model: response.model });
}
