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

## Phase status

- **Phase 1 (this code): MVP** — auth, schema, dashboard + life score, tasks +
  goal cascade (kanban / year timeline / quarter burndown), habits (heatmap,
  streaks, year-in-pixels), wellbeing, journal, daily & weekly reviews,
  settings + JSON export, seed data.
- **Phase 2**: reminder dispatch (pg_cron → `/api/reminders/dispatch`),
  Telegram + Web Push channels, `/api/ingest/tasker` (docs will include the
  exact JSON shape + a ready-to-paste Tasker HTTP Request config), finances,
  learning log, Google Calendar read.
- **Phase 3**: correlation insights, AI review summaries (Anthropic API),
  full review workflows, gamification, PWA polish, multi-user scaffolding.
