import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

/**
 * Service-role client — BYPASSES RLS.
 *
 * Only for server-side cron dispatch and device-ingest route handlers
 * (Phase 2: /api/reminders/dispatch, /api/ingest/tasker). The `server-only`
 * import guard makes any accidental client-side import a build error, so the
 * service-role key can never reach the browser.
 */
export function createAdminClient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
