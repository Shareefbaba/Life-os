# Aurelius — Personal Life OS

A self-hosted-capable "Life OS" dashboard: goals that cascade from identity to
daily tasks, habits with streaks and heatmaps, mood/energy/sleep tracking,
journaling, structured reviews, and (in later phases) finances, reminders over
Telegram/Web Push, device ingest from Tasker, correlation insights, and AI
review summaries.

Built with **Next.js 15 (App Router, RSC) + TypeScript + Tailwind + shadcn/ui +
Supabase (Postgres, Auth, RLS)**. Dark mode by default, mobile-first,
installable as a PWA. See `CLAUDE.md` for the full conventions and
`PLAN.md` for the phase-gated roadmap.

## Local setup

Prereqs: Node 20+, Docker (for the local Supabase stack), the
[Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
npm install
cp .env.example .env.local        # fill NEXT_PUBLIC_SUPABASE_* + SUPABASE_SERVICE_ROLE_KEY

supabase start                    # boots Postgres/Auth/API; prints the keys
supabase db reset                 # applies migrations in supabase/migrations
npm run seed                      # ~90 days of demo data (demo@aurelius.local / aurelius-demo-123)

npm run dev                       # http://localhost:3000
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js dev server |
| `npm run build` | production build — must pass before committing app code |
| `npm run lint` / `npm run typecheck` | ESLint / `tsc --noEmit` |
| `npm test` | Vitest unit tests (dates, quick capture, streaks, life score) |
| `npm run db:types` | regenerate `src/lib/database.types.ts` from the local DB |
| `npm run db:reset` | re-apply migrations from scratch |
| `npm run seed` | wipe + reseed the demo user's data |
| `supabase test db` | RLS isolation tests (`supabase/tests/rls.test.sql`) |

## Architecture notes

- **Every table has RLS** (`USING` + `WITH CHECK` on `auth.uid() = user_id`)
  and an index on `user_id`. `supabase/tests/rls.test.sql` proves user A can
  never read or write user B's rows on any table.
- **Goal roll-up is in the database**: completing a task fires a trigger that
  recomputes `progress` on its goal and every ancestor
  (`supabase/migrations/20260712000003_functions_triggers.sql`).
- **All day-keyed logic runs in the user's profile timezone** (default
  `Asia/Kolkata`) via `src/lib/dates.ts`; day-keyed tables store `YYYY-MM-DD`.
- **Life Score** weights live in `profiles.life_score_weights` and are edited
  in Settings; missing signals renormalize (`src/lib/life-score.ts`).
- The **service-role key** is only reachable from `src/lib/supabase/admin.ts`
  (`server-only` guard) and is used by nothing in Phase 1 except the seed
  script; Phase 2 cron/ingest routes will use it server-side.
- Quick capture grammar: `gym tomorrow 7am #health !high ~45m`
  (dates, 12/24h times, `#tags`, `!low..!urgent`, `~estimates`).

## Reminders & notification channels (Phase 2)

Reminders are stored as **cron expression + IANA timezone**. A dumb scheduler
POSTs `/api/reminders/dispatch` every 5 minutes with
`Authorization: Bearer $CRON_SECRET`; the endpoint does all timezone, cron,
and quiet-hours logic, sends via the reminder's channel, logs to
`notification_log`, and computes `next_run_at`.

- **pg_cron (default):** run `supabase/setup/pg_cron_dispatch.sql` once
  against your hosted project (fill in your app URL + secret).
- **Swap to cron-job.org / node-cron:** point anything that can POST with a
  bearer header at the same endpoint — zero app changes.

Channels activate when their env vars exist (see `.env.example`):
**Telegram** (BotFather token + your chat ID in Settings — there's a "send
test" button), **Web Push** (VAPID keys; enable per device in Settings),
**ntfy.sh**, **WhatsApp Cloud API** (pre-approved UTILITY template only;
~₹0.115 + GST per India delivery), **Email** (Resend). Quiet hours are per
user in Settings — reminders due inside the window deliver when it ends.

## Tasker ingest (Phase 2)

`POST /api/ingest/tasker` upserts numeric day-keyed metrics into
`metrics_daily`. Auth is a per-device API key (generate in Settings → Tasker
device keys; only a sha256 hash is stored). Body is one metric or an array
(max 100):

```json
[
  { "key": "steps", "value": 9542 },
  { "key": "screen_time_min", "value": 184, "date": "2026-07-12" }
]
```

`date` defaults to today in your profile timezone; re-sending the same
key+date overwrites (last write wins), so cumulative counters are safe.

**Tasker HTTP Request config (ready to paste):**

| Field | Value |
| --- | --- |
| Method | POST |
| URL | `https://YOUR_APP_URL/api/ingest/tasker` |
| Headers | `X-API-Key: aur_…` (from Settings) ·  `Content-Type: application/json` |
| Body | `[{"key":"steps","value":%STEPS}]` |
| Timeout | 10s |

Typical profiles: *Time → every 30 min* sending `%STEPS`, or *Event →
Display Off* sending screen-time. The endpoint answers fast (single upsert)
and is rate-limited to 60 requests/min per key.

## Insights & AI (Phase 3)

- **Correlations** (`/insights`): pairwise Pearson across every daily series
  (mood, energy, sleep, steps, screen time, tasks done, habit %, spend) over
  the last 120 days, with a 14-shared-day minimum-sample guard and a |r| ≥
  0.25 noise floor. The page computes live and prefers last night's cached
  run; `POST /api/insights/recompute` (CRON_SECRET bearer) recomputes for all
  users nightly — the pg_cron schedule is in
  `supabase/setup/pg_cron_dispatch.sql`.
- **AI review summaries**: the Generate button on weekly/monthly/quarterly/
  annual reviews calls `POST /api/reviews/ai-summary`, which synthesizes the
  period's data plus the reviews one level below into a narrative + exactly
  three recommendations. Uses `claude-fable-5` with an automatic server-side
  fallback to `claude-opus-4-8`; set `ANTHROPIC_API_KEY` (and optionally
  `AURELIUS_AI_MODEL`).
- **Gamification**: XP accrues from completed tasks (by priority), habit
  completions, wellbeing entries, journal entries, and reviews; the level
  curve is quadratic (`src/lib/xp.ts`). Level + XP show on the dashboard.
- **Admin** (`/admin`): visible only when `app_metadata.role = "admin"` on the
  auth user (`update auth.users set raw_app_meta_data = raw_app_meta_data ||
  '{"role":"admin"}' where email = '...';`). Per-user row counts via the
  service role, server-side only.
- **Export**: full JSON, or any table as CSV, from Settings.

## Phase status

- **Phase 1 — done**: auth, schema, dashboard + life score, tasks + goal
  cascade (kanban / year timeline / quarter burndown), habits (heatmap,
  streaks, year-in-pixels), wellbeing, journal, daily & weekly reviews,
  settings + JSON export, seed data.
- **Phase 2 — done**: reminder dispatch (pg_cron → `/api/reminders/dispatch`)
  with quiet hours, Telegram / Web Push / ntfy / WhatsApp / Email channels,
  `/api/ingest/tasker` + device keys, finances (Sankey, donut, MoM,
  net worth, subscriptions), learning log, Google Calendar read.
- **Phase 3 — done**: correlation insights + nightly recompute, AI review
  summaries, full five-level review workflows, gamification (XP/levels +
  activity year-in-pixels), CSV export, PWA offline fallback, admin
  scaffolding with verified per-user isolation.
