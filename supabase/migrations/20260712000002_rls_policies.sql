-- RLS for every table: enabled at creation time, USING + WITH CHECK scoped to
-- auth.uid() = user_id (profiles: = id). No exceptions — the service-role key
-- (cron/ingest only) bypasses RLS by design; everything else is user-scoped.

-- profiles is keyed by id, not user_id
alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
-- no delete policy: profile rows are removed via the auth.users cascade

-- All user_id-owned tables share the same shape; generate the four policies.
do $$
declare
  t text;
begin
  foreach t in array array[
    'identities', 'goals', 'key_results', 'tasks', 'habits', 'habit_logs',
    'wellbeing_logs', 'accounts', 'transactions', 'subscriptions',
    'learning_items', 'journal_entries', 'reviews', 'metrics_daily',
    'reminders', 'notification_log', 'device_ingest_keys'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select using (auth.uid() = user_id)',
      t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for insert with check (auth.uid() = user_id)',
      t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t || '_update_own', t);
    execute format(
      'create policy %I on public.%I for delete using (auth.uid() = user_id)',
      t || '_delete_own', t);
  end loop;
end;
$$;
