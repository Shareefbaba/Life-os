import { DownloadIcon } from "lucide-react";

import { CsvExport } from "@/components/settings/csv-export";
import { IngestKeys } from "@/components/settings/ingest-keys";
import { NotificationsForm } from "@/components/settings/notifications-form";
import { ProfileForm } from "@/components/settings/profile-form";
import { PushToggle } from "@/components/settings/push-toggle";
import { RemindersManager } from "@/components/settings/reminders-manager";
import { WeightsForm } from "@/components/settings/weights-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { configuredChannels } from "@/lib/channels";
import { createClient, getUser } from "@/lib/supabase/server";
import type { LifeScoreWeights } from "@/lib/life-score";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const user = await getUser();

  const [{ data: profile }, { data: reminders }, { data: deviceKeys }, { data: googleToken }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user!.id).single(),
      supabase.from("reminders").select("*").order("created_at"),
      supabase
        .from("device_ingest_keys")
        .select("id, label, created_at, last_used_at")
        .order("created_at"),
      supabase.from("google_tokens").select("created_at").maybeSingle(),
    ]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Settings</h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileForm
              displayName={profile?.display_name ?? null}
              timezone={profile?.timezone ?? "Asia/Kolkata"}
              email={user!.email ?? ""}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Life Score weights</CardTitle>
            <CardDescription>
              How much each signal contributes to the daily gauge; saved values
              are normalized to sum to 100%.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <WeightsForm
              initial={profile?.life_score_weights as Partial<LifeScoreWeights> | null}
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>
            Channels light up automatically once their env vars are set
            (see .env.example). Telegram + Web Push are the defaults.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <NotificationsForm
            telegramChatId={profile?.telegram_chat_id ?? null}
            prefs={(profile?.notification_prefs as Record<string, unknown>) ?? {}}
            configured={configuredChannels()}
          />
          <PushToggle vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Reminders</CardTitle>
          <CardDescription>
            Cron + timezone; delivered by /api/reminders/dispatch every 5 minutes
            (pg_cron — see supabase/setup/pg_cron_dispatch.sql).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RemindersManager reminders={reminders ?? []} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tasker device keys</CardTitle>
            <CardDescription>
              Per-device API keys for POST /api/ingest/tasker (steps, screen
              time, …). Rotate by deleting and generating a new one.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <IngestKeys keys={deviceKeys ?? []} />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Google Calendar
                {googleToken ? (
                  <Badge variant="good">connected</Badge>
                ) : (
                  <Badge variant="outline">not connected</Badge>
                )}
              </CardTitle>
              <CardDescription>
                Read-only: today&apos;s events appear on the dashboard.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline">
                <a href="/api/google-calendar/connect">
                  {googleToken ? "Reconnect" : "Connect Google Calendar"}
                </a>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data export</CardTitle>
              <CardDescription>
                Everything as one JSON file, or a single table as CSV.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <Button asChild variant="outline" className="self-start">
                <a href="/settings/export" download>
                  <DownloadIcon className="size-4" /> Download JSON export
                </a>
              </Button>
              <CsvExport />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
