import { DownloadIcon } from "lucide-react";

import { ProfileForm } from "@/components/settings/profile-form";
import { WeightsForm } from "@/components/settings/weights-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient, getUser } from "@/lib/supabase/server";
import type { LifeScoreWeights } from "@/lib/life-score";

export const metadata = { title: "Settings" };

const PHASE2_SECTIONS = [
  {
    title: "Notification channels",
    description:
      "Telegram (primary), Web Push, ntfy.sh, WhatsApp utility templates, Email — with quiet hours.",
  },
  {
    title: "Tasker API keys",
    description:
      "Generate and rotate hashed per-device keys for the /api/ingest/tasker endpoint.",
  },
  {
    title: "Google Calendar",
    description: "Read-only calendar overlay on the dashboard and tasks views.",
  },
];

export default async function SettingsPage() {
  const supabase = await createClient();
  const user = await getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user!.id)
    .single();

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
          <CardTitle>Data export</CardTitle>
          <CardDescription>Everything you own, as one JSON file.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <a href="/settings/export" download>
              <DownloadIcon className="size-4" /> Download JSON export
            </a>
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {PHASE2_SECTIONS.map((section) => (
          <Card key={section.title} className="opacity-70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {section.title} <Badge variant="outline">Phase 2</Badge>
              </CardTitle>
              <CardDescription>{section.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}
