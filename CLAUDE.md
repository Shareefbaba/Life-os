# CLAUDE.md — Aurelius (Personal Life OS)

Aurelius is a self-hosted-capable personal "Life OS" dashboard for a single power user,
architected from day one to scale into a multi-user product. Modules: dashboard (Life
Score), tasks + goal hierarchy, habits, wellbeing, finances, learning log, journal,
reviews (with AI summaries), analytics/correlations, reminders, and device ingest
(Tasker).

## Tech stack (fixed — do not substitute)

- **Framework:** Next.js 15 (App Router) + TypeScript (`strict: true`) + React Server Components
- **UI:** Tailwind CSS + shadcn/ui (Radix primitives). Dark mode is the default; light mode via toggle.
- **Charts:** Recharts (base charts), Tremor (KPI cards / dashboard blocks), Nivo (calendar heatmap + Sankey **only**)
- **Backend:** Supabase — Postgres, Auth, Storage, RLS, Edge Functions, pg_cron
- **Auth:** Supabase Auth (email/password + Google OAuth), cookie sessions via `@supabase/ssr`
- **Data access:** Supabase JS client with generated TypeScript types; a server-only service-role client exists **only** for cron/ingest code paths
- **Scheduling:** pg_cron + pg_net hitting internal API routes. The scheduler must stay dumb and swappable (external cron or node-cron worker must work with zero app-logic change).
- **Notifications:** pluggable channel interface — Telegram Bot (primary), Web Push, ntfy.sh, WhatsApp Cloud API (utility templates), Email (Resend). Default enabled: Telegram + Web Push.
- **AI:** Anthropic API for review summaries (use the current most-capable model).

## Commands

```bash
npm run dev            # Next.js dev server
npm run build          # production build (must pass before any commit that touches app code)
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm test               # Vitest unit tests (correlation math, reminder due-time logic)
npm run db:types       # regenerate src/lib/database.types.ts from Supabase schema
npm run db:reset       # supabase db reset (re-applies migrations + seed)
npm run seed           # seed ~90 days of realistic sample data
supabase start         # local Supabase stack (Docker)
supabase migration new <name>   # new SQL migration in supabase/migrations/
```

## Hard rules (never violate)

1. **Every table gets RLS** — enabled at creation, with both `USING` and `WITH CHECK`
   policies scoped to `auth.uid() = user_id`, and an index on `user_id`. No exceptions,
   even for "internal" tables.
2. **Money is ₹ INR.** All currency formatting uses `Intl.NumberFormat('en-IN',
   { style: 'currency', currency: 'INR' })`. Store amounts as `numeric`, never floats in JS math paths (use paise-integer or a decimal helper where precision matters).
3. **Timezone default is `Asia/Kolkata`.** All "today" / due-date / streak logic is
   computed in the user's profile timezone, never the server's. Use date-only strings
   (`YYYY-MM-DD`) for day-keyed tables (habit_logs, wellbeing_logs, metrics_daily).
4. **Service-role key never reaches the browser.** It is used only in server-side
   route handlers for cron dispatch and device ingest (`server-only` import guard).
5. **RSC by default.** `"use client"` only for interactive charts, forms, and
   optimistic toggles. Data fetching happens on the server.
6. **Mobile-first.** Design each screen for a phone first; enhance for desktop.
7. **Secrets only via env vars**, all documented in `.env.example`. Never commit real keys.
8. **Cron-facing routes** (`/api/reminders/dispatch`, `/api/insights/recompute`) are
   protected by a `CRON_SECRET` bearer token. Ingest (`/api/ingest/tasker`) is
   protected by hashed per-device API keys (`X-API-Key`).

## Conventions

- **Structure:** `src/app` (routes), `src/components/ui` (shadcn), `src/components/<module>`,
  `src/lib` (supabase clients, utils, types), `src/lib/channels` (notification channel
  implementations), `supabase/migrations`, `supabase/seed`.
- **Supabase clients:** `src/lib/supabase/server.ts` (RSC/route handlers, cookie-based),
  `src/lib/supabase/client.ts` (browser), `src/lib/supabase/admin.ts` (service role,
  `import "server-only"`).
- **Mutations** use Server Actions co-located per module (`src/app/(app)/<module>/actions.ts`)
  with `revalidatePath`; optimistic UI on habit/task/mood toggles via `useOptimistic`.
- **Charts:** wrap every chart in a client component under `src/components/charts/`;
  one accent color, semantic good/warn/bad colors from CSS variables; every
  time-varying number gets a sparkline.
- **Naming:** snake_case in SQL, camelCase in TS; DB types generated, never hand-written.
- **Migrations are append-only** once pushed; fix mistakes with a new migration.
- **Commits:** small, per-feature, imperative mood ("Add habit heatmap"), and the build
  must pass first.

## Domain notes

- **Goal cascade:** identity → year → quarter (OKRs w/ key_results) → month → week →
  daily tasks. Completion **rolls up**: completing a task recomputes `progress` on its
  goal and each ancestor (SQL function + trigger, not app-side loops).
- **Life Score (0–100):** weighted blend of today's habit completion %, task execution %,
  mood, energy, sleep, budget adherence. Weights live in `profiles.life_score_weights`
  (jsonb) and are editable in Settings.
- **Streaks:** computed per habit cadence (daily/weekly) in the user's timezone;
  a "day" boundary is midnight Asia/Kolkata (or profile TZ), not UTC.
- **Reminders:** stored as cron expression + timezone; the dispatch endpoint does the
  timezone-aware "who is due" logic so the external scheduler stays dumb.
- **WhatsApp channel:** utility templates only — free-form business-initiated messages
  are not allowed outside the 24h customer-service window; each utility template to an
  India number costs ~₹0.115 + GST. Keep this comment in the implementation.
- **metrics_daily** is the generic store for device-ingested and derived series
  (steps, screen_time_min, …), keyed `UNIQUE(user_id, date, key)`.

## Testing focus

Priority test targets (Vitest + pgTAP or SQL-based checks):
1. Correlation math (Pearson, pairwise across daily series, minimum-sample guards).
2. Reminder due-time logic (cron + timezone → `next_run_at`, DST-free IST but must be TZ-generic).
3. RLS policies (user A cannot read/write user B's rows — every table).
