# Aurelius — Phase-Gated Build Plan

Build proceeds in three gated phases. Work stops for review at the end of each phase.
This document details Phase 1 fully; Phases 2 and 3 are outlined and will be expanded
into the same level of detail after the preceding phase is approved.

---

## Phase 1 — MVP (detailed plan)

**Scope:** Auth + RLS, full DB schema + migrations + seed, Dashboard Home with Life
Score, Tasks + goal hierarchy, Habits with heatmap/streaks, Wellbeing, Journal, basic
Reviews (daily/weekly), core charts. **No external integrations** (no Telegram, no
Tasker, no AI, no finances yet — the schema for those still ships in Phase 1 so
migrations stay clean).

### 1.0 Project scaffold
- `create-next-app` (Next.js 15, App Router, TS strict, Tailwind, src dir, ESLint).
- shadcn/ui init (dark default + light toggle via `next-themes`); install Recharts,
  Tremor, `@nivo/calendar`, `@nivo/sankey`, `@supabase/ssr`, `@supabase/supabase-js`,
  Vitest, Zod, `date-fns` + `date-fns-tz`.
- Base layout: app shell with sidebar (desktop) / bottom tab bar (mobile), route group
  `(app)` behind auth, `(auth)` for login/signup.
- PWA manifest + minimal service worker stub (Web Push wiring lands in Phase 2).
- `.env.example` with **every** secret documented (Supabase URL/anon/service, Telegram
  token, VAPID keys, ntfy topic, WhatsApp token/phone-id/template, Resend key,
  Anthropic key, CRON_SECRET) even though most are unused until Phase 2/3.

### 1.1 Database: migrations, RLS, types
One migration series creating **all** tables from the brief (profiles, identities,
goals, key_results, tasks, habits, habit_logs, wellbeing_logs, accounts, transactions,
subscriptions, learning_items, journal_entries, reviews, metrics_daily, reminders,
notification_log, device_ingest_keys), each with:
- `user_id uuid not null references auth.users` + **index**;
- RLS enabled with `USING (auth.uid() = user_id)` **and** `WITH CHECK` on every policy;
- unique constraints per brief (`habit_logs(habit_id,date)`, `wellbeing_logs(user_id,date)`,
  `metrics_daily(user_id,date,key)`);
- `profiles` auto-created via `on auth.users insert` trigger, with
  `timezone default 'Asia/Kolkata'` and default `life_score_weights` jsonb.
- **Goal roll-up:** SQL function + trigger — completing a task updates its goal's
  `progress` (done/total of linked tasks + child goals), recursing up `parent_goal_id`.
- Generated TS types (`npm run db:types`) checked into `src/lib/database.types.ts`.
- RLS tests: SQL test script asserting user A cannot select/insert/update user B rows
  on every table.

### 1.2 Auth
- Supabase Auth: email/password + Google OAuth; `@supabase/ssr` cookie sessions.
- Middleware protecting `(app)` routes → redirect to `/login`.
- `is_admin` helper reading `app_metadata.role` (scaffolding for future multi-user).
- Three clients: server (cookies), browser (anon), admin (service-role, `server-only`).

### 1.3 Seed script
- `npm run seed`: ~90 days of realistic data for one demo user — habits with plausible
  streaks/gaps, mood/energy/sleep with weekly rhythm + correlation between sleep and
  mood (so Phase 3 insights have signal), tasks across a goal cascade (1 identity →
  2 year goals → quarter OKRs with key results → month/week goals → daily tasks),
  journal entries, daily/weekly reviews, plus finance/learning rows for later phases.

### 1.4 Tasks + Goals (`/tasks`, `/goals`)
- Goal cascade CRUD: identity statements, year/quarter/month/week goals, key results;
  each level links to parent; progress bars everywhere (roll-up from §1.1).
- Task CRUD: priority, tags, energy label, est. minutes, due date, recurrence (jsonb
  rule; instances materialized on completion), goal link.
- Views: **Today list**, **Kanban** (backlog/doing/done, drag between columns),
  **Gantt/timeline** of goals across the year (Recharts-based custom timeline),
  **per-quarter burndown** (planned vs remaining tasks).
- **Natural-language quick capture**: "gym tomorrow 7am #health" → title/date/time/tag
  parser (chrono-node-style parsing in TS, unit-tested), with goal-link suggestion.
- Optimistic completion toggles.

### 1.5 Habits (`/habits`)
- Habit CRUD: daily/weekly cadence, target count, color, goal/identity link, archive.
- Tap-to-complete with optimistic `useOptimistic` update (upsert into habit_logs).
- **Nivo calendar heatmap** per habit (GitHub-style), **streak counter** (current +
  longest, timezone-aware), **year-in-pixels overview** across all habits.

### 1.6 Wellbeing (`/wellbeing`)
- Entry form: mood 1–9, energy 1–9, sleep hours + quality 1–5, note, quick tags
  (coffee, workout, stress, …); one row per day (upsert).
- **Year-in-pixels** mood grid; energy & sleep line/area trends; **sleep-vs-mood
  overlay** chart.
- Quick-entry widget reused on Dashboard Home.

### 1.7 Journal (`/journal`)
- Daily markdown entries (textarea + preview), writing prompts, mood link,
  full-text search (Postgres `tsvector`), **"on this day"** recall (same date in
  previous months/years).

### 1.8 Reviews — basic (`/reviews`)
- Daily + Weekly review workflows with Capture → Review → Plan steps.
- Pre-filled stats from other modules: task execution %, habit completion %, mood/energy
  averages, streak status. Stored in `reviews.capture/review/plan` jsonb.
- Monthly/quarterly/annual + AI summaries deferred to Phase 3.

### 1.9 Dashboard Home (`/`)
- **Life Score gauge** (0–100): weighted blend of today's habit %, task execution %,
  mood, energy, sleep vs target, budget adherence (budget term contributes 0 until
  Phase 2 finances; weights renormalize). Weights from profile, editable in Settings.
- Today's tasks (check off inline), today's habits (tap to check), current streaks,
  mood/energy quick entry, "This day last year" journal note.
- **30-day sparklines** for each core metric; **radar chart** of life balance across
  Health / Work / Learning / Money / Mind / Relationships (domain mapping via goal/habit
  tags).
- Upcoming reminders card renders from the reminders table (dispatch itself is Phase 2).

### 1.10 Settings (`/settings`) — Phase-1 subset
- Profile (display name, timezone), Life Score weight sliders, theme toggle,
  data export (JSON). Notification/Tasker/Google Calendar sections appear as disabled
  placeholders until Phase 2.

### 1.11 Phase 1 tests & exit criteria
- Vitest: NL quick-capture parser, streak computation, Life Score computation,
  goal roll-up (via SQL or integration harness).
- RLS test script passes on all tables.
- `npm run build`, `lint`, `typecheck` clean; seed data renders every Phase-1 chart on
  first run; installable PWA shell on mobile.
- **STOP for review.**

---

## Phase 2 — Integrations (outline)

1. **Reminder system:** cron-expression + timezone scheduling; `POST /api/reminders/dispatch`
   (CRON_SECRET-protected) computes due reminders in user TZ, sends, logs to
   notification_log, computes `next_run_at`; pg_cron + pg_net setup SQL, documented
   swap to cron-job.org / node-cron.
2. **Notification channels:** `send(channel, userId, {title, body, url})` interface;
   Telegram (BotFather onboarding flow + "Send test reminder" button), Web Push (VAPID +
   service worker), then ntfy / WhatsApp utility-template (with cost comment) / Resend
   email behind feature flags.
3. **Tasker ingest:** `POST /api/ingest/tasker` — `X-API-Key` (hashed, per-device keys
   with generate/rotate UI in Settings), batched upserts into metrics_daily, rate
   limiting, fast 200; README section with exact JSON shape + ready-to-paste Tasker
   HTTP Request config.
4. **Finances module (`/money`):** accounts, transactions, buckets (50/30/20
   savings-first), subscriptions with next-due auto-calc + renewal flags; Nivo Sankey
   (income → buckets → categories), donut, MoM bars, net-worth line, 10-second
   quick-add. All INR/en-IN.
5. **Learning log (`/learning`)** and **Google Calendar read** integration.
- **STOP for review.**

## Phase 3 — Polish & Intelligence (outline)

1. **Insights (`/insights`):** nightly `POST /api/insights/recompute` — pairwise Pearson
   correlations across all numeric daily series with minimum-sample guards; plain-English
   strongest relationships; scatter + trendline, correlation-matrix heatmap,
   day-of-week/time-of-day breakdowns. Correlation math fully unit-tested.
2. **AI summaries:** `POST /api/reviews/ai-summary` (Anthropic API, current
   most-capable model) — weekly/quarterly/annual narrative + 3 concrete
   recommendations; each higher-level review reads the level below.
3. **Full review workflows:** monthly/quarterly/annual with pre-fill from all modules.
4. **Gamification:** XP/levels from tasks/habits/reviews; year-in-pixels overview page.
5. **PWA polish, CSV/JSON export, admin/multi-user scaffolding** (roles, per-user
   isolation re-verified end-to-end).
- **Final review.**
