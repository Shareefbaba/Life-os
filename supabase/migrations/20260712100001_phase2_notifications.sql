-- Phase 2: notification infrastructure + Google Calendar tokens.
-- Migrations are append-only; this extends the Phase 1 schema.

-- Per-user notification preferences (enabled channels, quiet hours, ntfy topic):
-- { "quiet_hours": {"start": "22:30", "end": "07:30"}, "ntfy_topic": "...", ... }
alter table public.profiles
  add column notification_prefs jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- push_subscriptions: one row per browser/device Web Push subscription
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "push_subscriptions_select_own" on public.push_subscriptions
  for select using (auth.uid() = user_id);
create policy "push_subscriptions_insert_own" on public.push_subscriptions
  for insert with check (auth.uid() = user_id);
create policy "push_subscriptions_update_own" on public.push_subscriptions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "push_subscriptions_delete_own" on public.push_subscriptions
  for delete using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- google_tokens: offline refresh token for the read-only Calendar integration
-- ---------------------------------------------------------------------------
create table public.google_tokens (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.google_tokens enable row level security;
create policy "google_tokens_select_own" on public.google_tokens
  for select using (auth.uid() = user_id);
create policy "google_tokens_insert_own" on public.google_tokens
  for insert with check (auth.uid() = user_id);
create policy "google_tokens_update_own" on public.google_tokens
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "google_tokens_delete_own" on public.google_tokens
  for delete using (auth.uid() = user_id);

create trigger set_updated_at before update on public.google_tokens
  for each row execute function public.set_updated_at();
