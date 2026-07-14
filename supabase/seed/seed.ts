/**
 * Seed ~90 days of realistic demo data so every chart renders on first run.
 *
 * Usage:  npm run seed
 * Needs:  NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in env or .env.local
 *
 * Deterministic (seeded PRNG) and idempotent-ish: re-running wipes and
 * re-creates the demo user's data. Sleep→mood and exercise→mood correlations
 * are baked in on purpose so the Phase 3 insights engine has real signal.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

import {
  addDaysStr,
  dateRange,
  isoDow,
  monthStartStr,
  quarterOf,
  todayInTz,
  weekStartStr,
} from "../../src/lib/dates";
import type { Database, Json } from "../../src/lib/database.types";

// --- env ------------------------------------------------------------------
function loadDotEnvLocal() {
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^\s*([\w.]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    /* no .env.local — rely on the environment */
  }
}
loadDotEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (see .env.example).");
  process.exit(1);
}
const db = createClient<Database>(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// --- deterministic PRNG -----------------------------------------------------
let prngState = 42;
function rand(): number {
  prngState = (prngState * 1103515245 + 12345) % 2147483648;
  return prngState / 2147483648;
}
const chance = (p: number) => rand() < p;
const between = (lo: number, hi: number) => lo + rand() * (hi - lo);
const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

// --- constants ---------------------------------------------------------------
const TZ = "Asia/Kolkata";
const TODAY = todayInTz(TZ);
const START = addDaysStr(TODAY, -89);
const DAYS = dateRange(START, TODAY);
const DEMO_EMAIL = "demo@aurelius.local";
const DEMO_PASSWORD = "aurelius-demo-123";

async function ensureDemoUser(): Promise<string> {
  const { data: list } = await db.auth.admin.listUsers({ perPage: 200 });
  const existing = list?.users.find((u) => u.email === DEMO_EMAIL);
  if (existing) {
    console.log(`Demo user exists (${DEMO_EMAIL}); wiping their data…`);
    // FK cascades from these roots cover every user-owned table.
    for (const table of [
      "notification_log", "reminders", "device_ingest_keys", "metrics_daily",
      "reviews", "journal_entries", "learning_items", "subscriptions",
      "transactions", "accounts", "wellbeing_logs", "habit_logs", "habits",
      "tasks", "key_results", "goals", "identities",
    ] as const) {
      await db.from(table).delete().eq("user_id", existing.id);
    }
    return existing.id;
  }
  const { data, error } = await db.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: "Shareef (demo)" },
  });
  if (error) throw error;
  return data.user.id;
}

async function insert<T extends keyof Database["public"]["Tables"]>(
  table: T,
  rows: Database["public"]["Tables"][T]["Insert"][]
): Promise<Database["public"]["Tables"][T]["Row"][]> {
  if (rows.length === 0) return [];
  const { data, error } = await db.from(table).insert(rows as never).select();
  if (error) throw new Error(`${String(table)}: ${error.message}`);
  // The generic table name defeats supabase-js's query-type parser; the cast
  // is safe because we always select the full row.
  return (data ?? []) as unknown as Database["public"]["Tables"][T]["Row"][];
}

async function main() {
  const uid = await ensureDemoUser();
  console.log(`Seeding 90 days (${START} → ${TODAY}) for ${uid}`);

  await db
    .from("profiles")
    .update({ display_name: "Shareef", timezone: TZ })
    .eq("id", uid);

  // --- identities + goal cascade -------------------------------------------
  const identities = await insert("identities", [
    { user_id: uid, statement: "I am an athlete who trains daily", status: "developing" },
    { user_id: uid, statement: "I am a builder who ships", status: "integrated" },
    { user_id: uid, statement: "I am a lifelong learner", status: "developing" },
  ]);

  const year = TODAY.slice(0, 4);
  const yearGoals = await insert("goals", [
    {
      user_id: uid, level: "year", title: `Get to peak fitness in ${year}`,
      domain: "health", identity_id: identities[0].id,
      objective: "Run a half marathon; 12% body fat", target_date: `${year}-12-31`,
    },
    {
      user_id: uid, level: "year", title: "Launch and grow shareefbaba.com",
      domain: "work", identity_id: identities[1].id,
      objective: "Ship 4 quality projects; 1k newsletter subs", target_date: `${year}-12-31`,
    },
    {
      user_id: uid, level: "year", title: "Master applied AI engineering",
      domain: "learning", identity_id: identities[2].id,
      objective: "12 books, 4 courses, 2 certifications", target_date: `${year}-12-31`,
    },
  ]);

  const q = quarterOf(TODAY);
  const quarterGoals = await insert("goals", [
    {
      user_id: uid, level: "quarter", title: `Q${q.quarter}: Build running base`,
      domain: "health", parent_goal_id: yearGoals[0].id,
      objective: "Consistent 25 km weeks without injury", target_date: q.end,
    },
    {
      user_id: uid, level: "quarter", title: `Q${q.quarter}: Ship Aurelius MVP`,
      domain: "work", parent_goal_id: yearGoals[1].id,
      objective: "Life OS dashboard live on shareefbaba.com", target_date: q.end,
    },
  ]);

  await insert("key_results", [
    { user_id: uid, goal_id: quarterGoals[0].id, description: "Weekly mileage", metric: "km/week", target: 25, current: 18 },
    { user_id: uid, goal_id: quarterGoals[0].id, description: "Gym sessions", metric: "sessions", target: 36, current: 22 },
    { user_id: uid, goal_id: quarterGoals[1].id, description: "Modules shipped", metric: "modules", target: 8, current: 5 },
    { user_id: uid, goal_id: quarterGoals[1].id, description: "Beta users onboarded", metric: "users", target: 10, current: 3 },
  ]);

  const monthGoals = await insert("goals", [
    {
      user_id: uid, level: "month", title: "July: 100 km total distance",
      domain: "health", parent_goal_id: quarterGoals[0].id,
      target_date: addDaysStr(monthStartStr(TODAY), 30),
    },
    {
      user_id: uid, level: "month", title: "July: Phase-1 modules complete",
      domain: "work", parent_goal_id: quarterGoals[1].id,
      target_date: addDaysStr(monthStartStr(TODAY), 30),
    },
  ]);

  const thisWeek = weekStartStr(TODAY);
  const weekGoals = await insert("goals", [
    {
      user_id: uid, level: "week", title: "Run 3× + 2 strength sessions",
      domain: "health", parent_goal_id: monthGoals[0].id, target_date: addDaysStr(thisWeek, 6),
    },
    {
      user_id: uid, level: "week", title: "Finish habits + wellbeing modules",
      domain: "work", parent_goal_id: monthGoals[1].id, target_date: addDaysStr(thisWeek, 6),
    },
  ]);

  // --- habits ----------------------------------------------------------------
  const habitDefs = [
    { name: "Morning workout", cadence: "daily", target_count: 1, color: "#7c79eb", p: 0.78, goal_id: quarterGoals[0].id, identity_id: identities[0].id },
    { name: "Meditation", cadence: "daily", target_count: 1, color: "#4fb286", p: 0.66, identity_id: identities[2].id },
    { name: "Read 30 min", cadence: "daily", target_count: 1, color: "#e0b04c", p: 0.72, goal_id: yearGoals[2].id },
    { name: "No junk food", cadence: "daily", target_count: 1, color: "#d1666f", p: 0.6 },
    { name: "Long run", cadence: "weekly", target_count: 1, color: "#5aa7d1", p: 0.85, goal_id: quarterGoals[0].id },
    { name: "Write newsletter", cadence: "weekly", target_count: 1, color: "#a06cd5", p: 0.7, goal_id: yearGoals[1].id },
  ] as const;

  const habits = await insert(
    "habits",
    habitDefs.map((h) => ({
      user_id: uid, name: h.name, cadence: h.cadence, target_count: h.target_count,
      color: h.color, goal_id: "goal_id" in h ? h.goal_id : null,
      identity_id: "identity_id" in h ? h.identity_id : null,
    }))
  );

  // exercisedOn feeds the wellbeing correlation below
  const exercisedOn = new Set<string>();
  const habitLogs: Database["public"]["Tables"]["habit_logs"]["Insert"][] = [];
  habits.forEach((habit, i) => {
    const def = habitDefs[i];
    for (const date of DAYS) {
      if (def.cadence === "weekly") {
        // one log on a fixed weekday most weeks
        if (isoDow(date) === (def.name === "Long run" ? 6 : 7) && chance(def.p)) {
          habitLogs.push({ user_id: uid, habit_id: habit.id, date });
          if (def.name === "Long run") exercisedOn.add(date);
        }
        continue;
      }
      // daily: slightly better adherence in recent weeks, worse on weekends
      const recencyBoost = (DAYS.indexOf(date) / DAYS.length) * 0.12;
      const weekendDip = isoDow(date) >= 6 ? 0.12 : 0;
      if (chance(def.p + recencyBoost - weekendDip)) {
        habitLogs.push({ user_id: uid, habit_id: habit.id, date });
        if (def.name === "Morning workout") exercisedOn.add(date);
      }
    }
  });
  await insert("habit_logs", habitLogs);

  // --- wellbeing (sleep→mood + exercise→mood correlations baked in) -----------
  const wellbeing: Database["public"]["Tables"]["wellbeing_logs"]["Insert"][] = [];
  const sleepByDate = new Map<string, number>();
  for (const date of DAYS) {
    if (chance(0.06)) continue; // occasional missed entry
    const lateNight = chance(0.2);
    const sleep = Number(between(lateNight ? 5 : 6.4, lateNight ? 6.4 : 8.6).toFixed(1));
    sleepByDate.set(date, sleep);
    const sleepFactor = (sleep - 5) / 3.6; // 0..1
    const exercise = exercisedOn.has(date) ? 1 : 0;
    const mood = Math.max(1, Math.min(9, Math.round(3 + sleepFactor * 3.4 + exercise * 1.4 + between(-1, 1))));
    const energy = Math.max(1, Math.min(9, Math.round(2.5 + sleepFactor * 4 + exercise * 1 + between(-1, 1))));
    const tags: string[] = [];
    if (exercise) tags.push("workout");
    if (chance(0.3)) tags.push("coffee");
    if (mood <= 4 && chance(0.5)) tags.push("stress");
    wellbeing.push({
      user_id: uid, date, mood, energy,
      sleep_hours: sleep, sleep_quality: Math.max(1, Math.min(5, Math.round(sleepFactor * 4 + between(0.5, 1.5)))),
      tags, note: chance(0.25) ? pick(["Solid day.", "Felt scattered after lunch.", "Great deep-work block in the morning.", "Slept late, paid for it."]) : null,
    });
  }
  await insert("wellbeing_logs", wellbeing);

  // --- tasks -------------------------------------------------------------------
  const taskPool = [
    { title: "Interval run 6×400m", goal: weekGoals[0].id, tags: ["health"] },
    { title: "Strength: push day", goal: weekGoals[0].id, tags: ["health"] },
    { title: "Ship habit heatmap", goal: weekGoals[1].id, tags: ["aurelius"] },
    { title: "Write RLS tests", goal: weekGoals[1].id, tags: ["aurelius"] },
    { title: "Review AWS bill", goal: null, tags: ["ops", "money"] },
    { title: "Newsletter draft", goal: yearGoals[1].id, tags: ["writing"] },
    { title: "LeetCode session", goal: yearGoals[2].id, tags: ["learning"] },
    { title: "Groceries run", goal: null, tags: ["errand"] },
    { title: "Call parents", goal: null, tags: ["family"] },
    { title: "Robot arm calibration notes", goal: null, tags: ["robotics"] },
  ];
  const tasks: Database["public"]["Tables"]["tasks"]["Insert"][] = [];
  for (const date of DAYS) {
    const n = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const t = pick(taskPool);
      const done = date < TODAY ? chance(0.74) : chance(0.3);
      tasks.push({
        user_id: uid, title: t.title, goal_id: t.goal, tags: t.tags,
        due_date: date,
        priority: pick(["low", "medium", "medium", "high"]),
        energy_label: pick(["charges", "neutral", "neutral", "drains"]),
        est_minutes: pick([15, 30, 45, 60, 90]),
        status: done ? "done" : date < TODAY ? pick(["todo", "backlog"]) : pick(["todo", "todo", "doing"]),
        completed_at: done ? `${date}T${String(10 + Math.floor(rand() * 10)).padStart(2, "0")}:00:00+05:30` : null,
      });
    }
  }
  // a few undated backlog items
  for (const title of ["Plan Ladakh trip", "Refactor home server backups", "Research index funds"]) {
    tasks.push({ user_id: uid, title, status: "backlog", tags: ["someday"], priority: "medium" });
  }
  await insert("tasks", tasks);

  // --- journal -----------------------------------------------------------------
  const journal: Database["public"]["Tables"]["journal_entries"]["Insert"][] = [];
  for (const date of DAYS) {
    if (!chance(0.55)) continue;
    journal.push({
      user_id: uid, date,
      body_md: pick([
        "Good momentum on **Aurelius** today. The goal cascade finally clicks.",
        "Morning run along the lake. Legs heavy but head clear.\n\nGrateful for: coffee, quiet mornings, compilers.",
        "Long day at work. Shipped the ingest pipeline. Need better sleep hygiene.",
        "Read before bed instead of scrolling — it works every single time.",
        "Weekend reset: meal prep, long walk, called home. Batteries recharged.",
      ]),
    });
  }
  // “This day last year” entries
  for (const delta of [365, 366]) {
    journal.push({
      user_id: uid, date: addDaysStr(TODAY, -delta),
      body_md: "One year ago: sketched the first version of a *life dashboard* idea in a notebook. Someday → today.",
    });
  }
  await insert("journal_entries", journal);

  // --- reviews (daily for last 10 days, weekly for ~12 weeks) --------------------
  const reviews: Database["public"]["Tables"]["reviews"]["Insert"][] = [];
  for (let i = 1; i <= 10; i++) {
    const date = addDaysStr(TODAY, -i);
    reviews.push({
      user_id: uid, level: "daily", period_start: date, period_end: date,
      capture: { wins: pick(["Shipped on time", "No junk food all day", "Great workout"]), drains: pick(["Meetings", "Late night", "Context switching"]) } as unknown as Json,
      review: { rating: Math.ceil(between(2, 5)) } as unknown as Json,
      plan: { top_priority: pick(["Deep work on Aurelius", "Long run", "Write newsletter"]) } as unknown as Json,
    });
  }
  for (let i = 1; i <= 12; i++) {
    const wkStart = addDaysStr(thisWeek, -7 * i);
    reviews.push({
      user_id: uid, level: "weekly", period_start: wkStart, period_end: addDaysStr(wkStart, 6),
      capture: { execution_pct: Math.round(between(55, 92)), habit_pct: Math.round(between(50, 95)) } as unknown as Json,
      review: { kept_promises: chance(0.7), theme: pick(["consistency", "recovery", "shipping", "focus"]) } as unknown as Json,
      plan: { focus: pick(["Mileage base", "MVP polish", "Sleep by 11pm", "Less social media"]) } as unknown as Json,
    });
  }
  await insert("reviews", reviews);

  // --- metrics_daily (steps + screen time, correlated with exercise/mood) -------
  const metrics: Database["public"]["Tables"]["metrics_daily"]["Insert"][] = [];
  for (const date of DAYS) {
    const exercise = exercisedOn.has(date) ? 1 : 0;
    metrics.push({
      user_id: uid, date, key: "steps",
      value: Math.round(between(3500, 7500) + exercise * between(3000, 6000)),
    });
    const badSleep = (sleepByDate.get(date) ?? 7) < 6.2;
    metrics.push({
      user_id: uid, date, key: "screen_time_min",
      value: Math.round(
        between(140, 280) - exercise * between(20, 60) + (badSleep ? between(40, 90) : 0)
      ),
    });
  }
  await insert("metrics_daily", metrics);

  // --- finances (module UI ships in Phase 2; data ready for charts) --------------
  const accounts = await insert("accounts", [
    { user_id: uid, name: "HDFC Salary", type: "bank", balance: 284500 },
    { user_id: uid, name: "Cash", type: "cash", balance: 6200 },
    { user_id: uid, name: "Zerodha", type: "investment", balance: 512000 },
  ]);
  const txns: Database["public"]["Tables"]["transactions"]["Insert"][] = [];
  for (const date of DAYS) {
    if (date.endsWith("-01")) {
      txns.push({ user_id: uid, account_id: accounts[0].id, amount: 185000, direction: "in", category: "salary", bucket: "personal", occurred_on: date, note: "Monthly salary" });
      txns.push({ user_id: uid, account_id: accounts[0].id, amount: 32000, direction: "out", category: "rent", bucket: "needs", occurred_on: date });
      txns.push({ user_id: uid, account_id: accounts[2].id, amount: 40000, direction: "out", category: "sip", bucket: "savings", occurred_on: date, note: "Index fund SIP" });
    }
    if (chance(0.5)) txns.push({ user_id: uid, account_id: accounts[0].id, amount: Math.round(between(120, 900)), direction: "out", category: pick(["food", "groceries", "transport", "entertainment"]), bucket: pick(["needs", "wants"]), occurred_on: date });
  }
  await insert("transactions", txns);
  await insert("subscriptions", [
    { user_id: uid, name: "Netflix", amount: 649, cadence: "monthly", next_due: addDaysStr(TODAY, 9), category: "entertainment" },
    { user_id: uid, name: "Claude Pro", amount: 1700, cadence: "monthly", next_due: addDaysStr(TODAY, 4), category: "tools" },
    { user_id: uid, name: "AWS", amount: 2100, cadence: "monthly", next_due: addDaysStr(TODAY, 15), category: "infra" },
    { user_id: uid, name: "Domain shareefbaba.com", amount: 1200, cadence: "yearly", next_due: addDaysStr(TODAY, 120), category: "infra" },
  ]);

  // --- learning -------------------------------------------------------------------
  await insert("learning_items", [
    { user_id: uid, type: "book", title: "Deep Work", status: "done", progress: 100, takeaways: ["Schedule deep blocks", "Embrace boredom"], goal_id: yearGoals[2].id },
    { user_id: uid, type: "book", title: "Atomic Habits", status: "in_progress", progress: 60, takeaways: ["Identity first", "Make it obvious"], goal_id: yearGoals[2].id },
    { user_id: uid, type: "course", title: "MLOps Zoomcamp", status: "in_progress", progress: 45, goal_id: yearGoals[2].id, takeaways: [] },
    { user_id: uid, type: "podcast", title: "Lex #452 — Robotics at scale", status: "done", progress: 100, takeaways: [] },
    { user_id: uid, type: "article", title: "Postgres RLS in production", status: "backlog", progress: 0, takeaways: [] },
  ]);

  // --- reminders (dispatch ships in Phase 2; visible on dashboard now) -------------
  await insert("reminders", [
    { user_id: uid, title: "Evening review", body: "Close the day: mood, journal, plan tomorrow.", channel: "telegram", schedule_cron: "30 21 * * *", timezone: TZ },
    { user_id: uid, title: "Drink water", channel: "webpush", schedule_cron: "0 10,13,16,19 * * *", timezone: TZ },
    { user_id: uid, title: "Weekly review", body: "Sunday reset — 30 minutes.", channel: "telegram", schedule_cron: "0 18 * * 0", timezone: TZ },
  ]);

  console.log("Seed complete.");
  console.log(`Sign in with ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
