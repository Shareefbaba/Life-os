-- Phase 3: cached insight computations (nightly correlation runs).
create table public.insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'correlations' check (kind in ('correlations')),
  payload jsonb not null default '{}'::jsonb,
  computed_at timestamptz not null default now()
);
create index insights_user_id_idx on public.insights (user_id);
create index insights_user_kind_idx on public.insights (user_id, kind, computed_at desc);

alter table public.insights enable row level security;
create policy "insights_select_own" on public.insights
  for select using (auth.uid() = user_id);
create policy "insights_insert_own" on public.insights
  for insert with check (auth.uid() = user_id);
create policy "insights_update_own" on public.insights
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "insights_delete_own" on public.insights
  for delete using (auth.uid() = user_id);
