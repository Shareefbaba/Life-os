import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser, isAdmin } from "@/lib/supabase/server";

export const metadata = { title: "Admin" };

/**
 * Multi-user scaffolding: visible only to users whose auth record carries
 * app_metadata.role = "admin" (set via the Supabase dashboard or:
 *   update auth.users set raw_app_meta_data =
 *     raw_app_meta_data || '{"role":"admin"}' where email = '...';
 * ). Everyone else gets a 404. Uses the service-role client server-side only.
 */
export default async function AdminPage() {
  const user = await getUser();
  if (!isAdmin(user)) notFound();

  const admin = createAdminClient();
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, display_name, timezone, created_at")
    .limit(200);

  const countFor = async (table: "tasks" | "habit_logs" | "journal_entries", userId: string) => {
    const { count } = await admin
      .from(table)
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);
    return count ?? 0;
  };

  const rows = await Promise.all(
    (profiles ?? []).map(async (profile) => ({
      profile,
      tasks: await countFor("tasks", profile.id),
      habitLogs: await countFor("habit_logs", profile.id),
      journal: await countFor("journal_entries", profile.id),
    }))
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h1 className="text-xl font-semibold tracking-tight">Admin</h1>
        <Badge variant="warn">service-role view</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Users ({rows.length})</CardTitle>
          <CardDescription>
            Per-user isolation is enforced by RLS (verified by
            supabase/tests/rls.test.sql); this view uses the service role and
            never leaves the server.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted-foreground border-b text-left text-xs">
                <th className="pb-2 pr-4 font-medium">User</th>
                <th className="pb-2 pr-4 font-medium">Timezone</th>
                <th className="pb-2 pr-4 font-medium">Joined</th>
                <th className="pb-2 pr-4 text-right font-medium">Tasks</th>
                <th className="pb-2 pr-4 text-right font-medium">Habit logs</th>
                <th className="pb-2 text-right font-medium">Journal</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ profile, tasks, habitLogs, journal }) => (
                <tr key={profile.id} className="border-b last:border-0">
                  <td className="py-2 pr-4">
                    {profile.display_name ?? profile.id.slice(0, 8)}
                  </td>
                  <td className="text-muted-foreground py-2 pr-4">{profile.timezone}</td>
                  <td className="text-muted-foreground py-2 pr-4">
                    {profile.created_at.slice(0, 10)}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">{tasks}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{habitLogs}</td>
                  <td className="py-2 text-right tabular-nums">{journal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
