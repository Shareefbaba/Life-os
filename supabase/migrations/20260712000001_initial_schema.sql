-- Aurelius initial schema.
-- Every user-owned table: uuid PK, user_id -> auth.users (indexed), created_at.
-- RLS policies live in 20260712000002_rls_policies.sql (same deploy batch).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users; auto-created by trigger)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone text not null default 'Asia/Kolkata',
  -- Life Score weights; must mirror DEFAULT_LIFE_SCORE_WEIGHTS in src/lib/life-score.ts
  life_score_weights jsonb not null default '{
    "habits": 0.25, "tasks": 0.25, "mood": 0.15,
    "energy": 0.10, "sleep": 0.15, "budget": 0.10
  }'::jsonb,
  telegram_chat_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- identities: "I am a person who ..." statements at the top of the cascade
-- ---------------------------------------------------------------------------
create table public.identities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  statement text not null,
  status text not null default 'aspirational'
    check (status in ('aspirational', 'developing', 'integrated')),
  created_at timestamptz not null default now()
);
create index identities_user_id_idx on public.identities (user_id);

-- ---------------------------------------------------------------------------
-- goals: year -> quarter -> month -> week cascade (parent_goal_id)
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  parent_goal_id uuid references public.goals (id) on delete set null,
  identity_id uuid references public.identities (id) on delete set null,
  level text not null check (level in ('year', 'quarter', 'month', 'week')),
  title text not null,
  description text,
  objective text,
  domain text check (domain in ('health', 'work', 'learning', 'money', 'mind', 'relationships')),
  target_date date,
  progress numeric(5, 1) not null default 0 check (progress >= 0 and progress <= 100),
  status text not null default 'active'
    check (status in ('active', 'completed', 'paused', 'dropped')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index goals_user_id_idx on public.goals (user_id);
create index goals_parent_goal_id_idx on public.goals (parent_goal_id);

-- ---------------------------------------------------------------------------
-- key_results: measurable KRs on quarterly OKR goals
-- ---------------------------------------------------------------------------
create table public.key_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  description text not null,
  metric text,
  target numeric not null default 100,
  current numeric not null default 0,
  created_at timestamptz not null default now()
);
create index key_results_user_id_idx on public.key_results (user_id);
create index key_results_goal_id_idx on public.key_results (goal_id);

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  title text not null,
  notes text,
  due_date date,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  tags text[] not null default '{}',
  energy_label text check (energy_label in ('charges', 'neutral', 'drains')),
  est_minutes integer check (est_minutes > 0),
  status text not null default 'todo'
    check (status in ('backlog', 'todo', 'doing', 'done')),
  recurrence jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_user_id_idx on public.tasks (user_id);
create index tasks_goal_id_idx on public.tasks (goal_id);
create index tasks_user_due_idx on public.tasks (user_id, due_date);

-- ---------------------------------------------------------------------------
-- habits + habit_logs (day-keyed by date string in user's timezone)
-- ---------------------------------------------------------------------------
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  cadence text not null default 'daily' check (cadence in ('daily', 'weekly')),
  target_count integer not null default 1 check (target_count > 0),
  goal_id uuid references public.goals (id) on delete set null,
  identity_id uuid references public.identities (id) on delete set null,
  color text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index habits_user_id_idx on public.habits (user_id);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  date date not null,
  count integer not null default 1 check (count > 0),
  created_at timestamptz not null default now(),
  unique (habit_id, date)
);
create index habit_logs_user_id_idx on public.habit_logs (user_id);
create index habit_logs_user_date_idx on public.habit_logs (user_id, date);

-- ---------------------------------------------------------------------------
-- wellbeing_logs: one row per user per day
-- ---------------------------------------------------------------------------
create table public.wellbeing_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  mood integer check (mood between 1 and 9),
  energy integer check (energy between 1 and 9),
  sleep_hours numeric(4, 2) check (sleep_hours >= 0 and sleep_hours <= 24),
  sleep_quality integer check (sleep_quality between 1 and 5),
  note text,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, date)
);
create index wellbeing_logs_user_id_idx on public.wellbeing_logs (user_id);

-- ---------------------------------------------------------------------------
-- finances (module ships in Phase 2; schema ships now to keep migrations clean)
-- ---------------------------------------------------------------------------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  type text not null default 'bank'
    check (type in ('bank', 'cash', 'credit', 'wallet', 'investment')),
  balance numeric(14, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index accounts_user_id_idx on public.accounts (user_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid references public.accounts (id) on delete set null,
  amount numeric(14, 2) not null check (amount >= 0),
  direction text not null check (direction in ('in', 'out')),
  category text not null,
  bucket text not null default 'needs'
    check (bucket in ('needs', 'wants', 'savings', 'business', 'personal', 'investment')),
  note text,
  occurred_on date not null,
  created_at timestamptz not null default now()
);
create index transactions_user_id_idx on public.transactions (user_id);
create index transactions_user_occurred_idx on public.transactions (user_id, occurred_on);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  cadence text not null default 'monthly'
    check (cadence in ('weekly', 'monthly', 'quarterly', 'yearly')),
  next_due date,
  category text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_user_id_idx on public.subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- learning_items (module ships in Phase 2)
-- ---------------------------------------------------------------------------
create table public.learning_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null default 'book'
    check (type in ('book', 'course', 'article', 'podcast', 'video')),
  title text not null,
  status text not null default 'backlog'
    check (status in ('backlog', 'in_progress', 'done', 'abandoned')),
  progress integer not null default 0 check (progress between 0 and 100),
  notes text,
  takeaways text[] not null default '{}',
  goal_id uuid references public.goals (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index learning_items_user_id_idx on public.learning_items (user_id);

-- ---------------------------------------------------------------------------
-- journal_entries with full-text search
-- ---------------------------------------------------------------------------
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  body_md text not null,
  mood_ref uuid references public.wellbeing_logs (id) on delete set null,
  search tsvector generated always as (to_tsvector('english', coalesce(body_md, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_entries_user_id_idx on public.journal_entries (user_id);
create index journal_entries_user_date_idx on public.journal_entries (user_id, date);
create index journal_entries_search_idx on public.journal_entries using gin (search);

-- ---------------------------------------------------------------------------
-- reviews: daily/weekly now; monthly/quarterly/annual + ai_summary in Phase 3
-- ---------------------------------------------------------------------------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  level text not null
    check (level in ('daily', 'weekly', 'monthly', 'quarterly', 'annual')),
  period_start date not null,
  period_end date not null,
  capture jsonb not null default '{}'::jsonb,
  review jsonb not null default '{}'::jsonb,
  plan jsonb not null default '{}'::jsonb,
  ai_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, level, period_start)
);
create index reviews_user_id_idx on public.reviews (user_id);

-- ---------------------------------------------------------------------------
-- metrics_daily: generic day-keyed numeric series (Tasker ingest + derived)
-- ---------------------------------------------------------------------------
create table public.metrics_daily (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date date not null,
  key text not null,
  value numeric not null,
  created_at timestamptz not null default now(),
  unique (user_id, date, key)
);
create index metrics_daily_user_id_idx on public.metrics_daily (user_id);
create index metrics_daily_user_key_date_idx on public.metrics_daily (user_id, key, date);

-- ---------------------------------------------------------------------------
-- reminders + notification_log (dispatch lands in Phase 2)
-- ---------------------------------------------------------------------------
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  channel text not null default 'telegram'
    check (channel in ('telegram', 'webpush', 'ntfy', 'whatsapp', 'email')),
  schedule_cron text not null,
  next_run_at timestamptz,
  timezone text not null default 'Asia/Kolkata',
  active boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reminders_user_id_idx on public.reminders (user_id);
create index reminders_due_idx on public.reminders (next_run_at) where active;

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reminder_id uuid references public.reminders (id) on delete set null,
  channel text not null,
  status text not null check (status in ('sent', 'failed')),
  sent_at timestamptz not null default now(),
  error text
);
create index notification_log_user_id_idx on public.notification_log (user_id);

-- ---------------------------------------------------------------------------
-- device_ingest_keys: hashed per-device API keys for /api/ingest/tasker
-- ---------------------------------------------------------------------------
create table public.device_ingest_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  key_hash text not null unique,
  label text not null,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index device_ingest_keys_user_id_idx on public.device_ingest_keys (user_id);
