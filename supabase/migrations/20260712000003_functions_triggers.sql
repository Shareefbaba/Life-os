-- Profile auto-creation, updated_at maintenance, and the goal progress
-- roll-up (SQL function + triggers — never app-side loops).

-- ---------------------------------------------------------------------------
-- Auto-create a profile row for every new auth user
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'goals', 'tasks', 'habits', 'accounts', 'subscriptions',
    'learning_items', 'journal_entries', 'reviews', 'reminders'
  ]
  loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Goal progress roll-up
--
-- A goal's progress is the completion ratio of its direct children:
--   * each linked task counts 1 when status = 'done', else 0
--   * each child goal contributes progress/100
--   * each key result contributes least(current/target, 1)
-- progress = 100 * (sum of contributions) / (number of children)
-- Completing a task therefore ticks its goal AND every ancestor up the chain.
-- ---------------------------------------------------------------------------
create or replace function public.compute_goal_progress(g uuid)
returns numeric
language sql
stable
as $$
  with parts as (
    select count(*) filter (where status = 'done')::numeric as done,
           count(*)::numeric as total
    from public.tasks where goal_id = g
    union all
    select coalesce(sum(least(progress, 100) / 100.0), 0), count(*)::numeric
    from public.goals where parent_goal_id = g
    union all
    select coalesce(sum(least(case when target = 0 then 1 else current / target end, 1)), 0),
           count(*)::numeric
    from public.key_results where goal_id = g
  )
  select case when sum(total) = 0 then 0
              else round(100.0 * sum(done) / sum(total), 1)
         end
  from parts;
$$;

-- Walk from a goal up to the root, recomputing progress at each level.
create or replace function public.rollup_goal_progress(start_goal uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  g uuid := start_goal;
  guard int := 0;
begin
  while g is not null and guard < 20 loop
    update public.goals set progress = public.compute_goal_progress(g)
    where id = g;
    select parent_goal_id into g from public.goals where id = g;
    guard := guard + 1;
  end loop;
end;
$$;

create or replace function public.on_task_change_rollup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') and new.goal_id is not null then
    perform public.rollup_goal_progress(new.goal_id);
  end if;
  if tg_op in ('UPDATE', 'DELETE')
     and old.goal_id is not null
     and (tg_op = 'DELETE' or old.goal_id is distinct from new.goal_id) then
    perform public.rollup_goal_progress(old.goal_id);
  end if;
  return coalesce(new, old);
end;
$$;

create trigger tasks_rollup_progress
  after insert or delete or update of status, goal_id on public.tasks
  for each row execute function public.on_task_change_rollup();

create or replace function public.on_key_result_change_rollup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.rollup_goal_progress(coalesce(new.goal_id, old.goal_id));
  if tg_op = 'UPDATE' and old.goal_id is distinct from new.goal_id then
    perform public.rollup_goal_progress(old.goal_id);
  end if;
  return coalesce(new, old);
end;
$$;

create trigger key_results_rollup_progress
  after insert or delete or update of current, target, goal_id on public.key_results
  for each row execute function public.on_key_result_change_rollup();

-- Re-parenting or deleting a goal recomputes the affected parents. The
-- trigger fires only on parent_goal_id changes (not progress writes), so the
-- roll-up loop above cannot re-enter it.
create or replace function public.on_goal_reparent_rollup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op in ('INSERT', 'UPDATE') and new.parent_goal_id is not null then
    perform public.rollup_goal_progress(new.parent_goal_id);
  end if;
  if tg_op in ('UPDATE', 'DELETE')
     and old.parent_goal_id is not null
     and (tg_op = 'DELETE' or old.parent_goal_id is distinct from new.parent_goal_id) then
    perform public.rollup_goal_progress(old.parent_goal_id);
  end if;
  return coalesce(new, old);
end;
$$;

create trigger goals_reparent_rollup
  after insert or delete or update of parent_goal_id on public.goals
  for each row execute function public.on_goal_reparent_rollup();
