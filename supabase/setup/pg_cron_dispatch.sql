-- Scheduler setup: pg_cron + pg_net ping the dispatch endpoint every 5 min.
--
-- This is deliberately NOT a migration — the scheduler is swappable
-- infrastructure, not schema. Run it once against your hosted Supabase
-- project (SQL editor) after deploying the app, substituting the two values.
--
-- Swapping schedulers later requires zero app changes:
--   * cron-job.org: POST https://YOUR_APP_URL/api/reminders/dispatch
--       with header  Authorization: Bearer YOUR_CRON_SECRET   every 5 min
--   * node-cron on EC2:
--       cron.schedule('*/5 * * * *', () => fetch(url, { method: 'POST',
--         headers: { Authorization: `Bearer ${process.env.CRON_SECRET}` } }))

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'aurelius-reminders-dispatch',
  '*/5 * * * *',
  $$
  select net.http_post(
    url     := 'https://YOUR_APP_URL/api/reminders/dispatch',
    headers := jsonb_build_object(
      'Authorization', 'Bearer YOUR_CRON_SECRET',
      'Content-Type', 'application/json'
    ),
    body    := '{}'::jsonb
  );
  $$
);

-- Nightly insights recompute (02:30 UTC = 08:00 IST).
select cron.schedule(
  'aurelius-insights-recompute',
  '30 2 * * *',
  $$
  select net.http_post(
    url     := 'https://YOUR_APP_URL/api/insights/recompute',
    headers := jsonb_build_object(
      'Authorization', 'Bearer YOUR_CRON_SECRET',
      'Content-Type', 'application/json'
    ),
    body    := '{}'::jsonb
  );
  $$
);

-- To inspect:  select * from cron.job;
-- To remove:   select cron.unschedule('aurelius-reminders-dispatch');
--              select cron.unschedule('aurelius-insights-recompute');
