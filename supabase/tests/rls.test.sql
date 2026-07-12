-- RLS isolation tests — run with `supabase test db`.
-- Asserts user A's rows are invisible and immutable to user B on EVERY table.
begin;

create extension if not exists pgtap with schema extensions;

-- Two throwaway auth users.
insert into auth.users (id, email)
values
  ('00000000-0000-0000-0000-00000000000a', 'user-a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'user-b@test.local');

-- Helper: impersonate a user the way PostgREST does.
create or replace function test_impersonate(uid uuid)
returns void language plpgsql as $$
begin
  execute format(
    'set local request.jwt.claims = ''{"sub": "%s", "role": "authenticated"}''', uid);
  set local role authenticated;
end;
$$;

create or replace function test_reset_role()
returns void language plpgsql as $$
begin
  reset role;
end;
$$;

-- Seed one row per table as user A (as superuser; RLS checked on read/write below).
do $$
declare
  a uuid := '00000000-0000-0000-0000-00000000000a';
  goal uuid;
  habit uuid;
begin
  insert into public.identities (id, user_id, statement)
    values (gen_random_uuid(), a, 'I am consistent');
  insert into public.goals (id, user_id, level, title)
    values (gen_random_uuid(), a, 'year', 'Test goal') returning id into goal;
  insert into public.key_results (user_id, goal_id, description) values (a, goal, 'KR');
  insert into public.tasks (user_id, title) values (a, 'Test task');
  insert into public.habits (id, user_id, name)
    values (gen_random_uuid(), a, 'Gym') returning id into habit;
  insert into public.habit_logs (user_id, habit_id, date) values (a, habit, current_date);
  insert into public.wellbeing_logs (user_id, date, mood) values (a, current_date, 7);
  insert into public.accounts (user_id, name) values (a, 'HDFC');
  insert into public.transactions (user_id, amount, direction, category, occurred_on)
    values (a, 100, 'out', 'food', current_date);
  insert into public.subscriptions (user_id, name, amount) values (a, 'Netflix', 649);
  insert into public.learning_items (user_id, title) values (a, 'SICP');
  insert into public.journal_entries (user_id, date, body_md) values (a, current_date, 'hello');
  insert into public.reviews (user_id, level, period_start, period_end)
    values (a, 'daily', current_date, current_date);
  insert into public.metrics_daily (user_id, date, key, value)
    values (a, current_date, 'steps', 9000);
  insert into public.reminders (user_id, title, schedule_cron)
    values (a, 'Drink water', '0 10 * * *');
  insert into public.notification_log (user_id, channel, status)
    values (a, 'telegram', 'sent');
  insert into public.device_ingest_keys (user_id, key_hash, label)
    values (a, 'hash', 'pixel');
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values (a, 'https://push.example/ep1', 'p256dh-key', 'auth-secret');
  insert into public.google_tokens (user_id, refresh_token) values (a, 'refresh');
  insert into public.insights (user_id, payload) values (a, '{}'::jsonb);
  update public.profiles set display_name = 'A' where id = a;
end;
$$;

select plan(63);

-- For each table: (1) A sees own row, (2) B sees nothing, (3) B cannot steal
-- the row via update (0 rows affected under RLS).
do $$
declare
  a uuid := '00000000-0000-0000-0000-00000000000a';
  b uuid := '00000000-0000-0000-0000-00000000000b';
  t text;
  n bigint;
  tables text[] := array[
    'identities', 'goals', 'key_results', 'tasks', 'habits', 'habit_logs',
    'wellbeing_logs', 'accounts', 'transactions', 'subscriptions',
    'learning_items', 'journal_entries', 'reviews', 'metrics_daily',
    'reminders', 'notification_log', 'device_ingest_keys',
    'push_subscriptions', 'google_tokens', 'insights'
  ];
begin
  foreach t in array tables loop
    -- A sees own row
    perform test_impersonate(a);
    execute format('select count(*) from public.%I', t) into n;
    perform ok(n = 1, format('%s: owner sees own row', t));
    perform test_reset_role();

    -- B sees nothing
    perform test_impersonate(b);
    execute format('select count(*) from public.%I', t) into n;
    perform ok(n = 0, format('%s: other user sees no rows', t));

    -- B cannot update A's rows (RLS filters them out)
    execute format('update public.%I set user_id = %L where true', t, b);
    get diagnostics n = row_count;
    perform ok(n = 0, format('%s: other user cannot update rows', t));
    perform test_reset_role();
  end loop;

  -- profiles (keyed by id)
  perform test_impersonate(a);
  select count(*) into n from public.profiles;
  perform ok(n = 1, 'profiles: owner sees only own profile');
  perform test_reset_role();

  perform test_impersonate(b);
  select count(*) into n from public.profiles where id = a;
  perform ok(n = 0, 'profiles: other user cannot see profile');
  update public.profiles set display_name = 'stolen' where id = a;
  get diagnostics n = row_count;
  perform ok(n = 0, 'profiles: other user cannot update profile');
  perform test_reset_role();
end;
$$;

select * from finish();
rollback;
