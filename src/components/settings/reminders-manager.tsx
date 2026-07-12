"use client";

import * as React from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import {
  createReminder,
  deleteReminder,
  setReminderActive,
} from "@/app/(app)/settings/notification-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Tables } from "@/lib/database.types";

const PRESETS: Array<{ label: string; cron: string }> = [
  { label: "Daily at 21:30", cron: "30 21 * * *" },
  { label: "Weekdays at 09:00", cron: "0 9 * * 1-5" },
  { label: "Every Sunday 18:00", cron: "0 18 * * 0" },
  { label: "Every hour 10:00–19:00", cron: "0 10-19 * * *" },
  { label: "Custom…", cron: "" },
];

export function RemindersManager({ reminders }: { reminders: Tables<"reminders">[] }) {
  const [open, setOpen] = React.useState(false);
  const [preset, setPreset] = React.useState(PRESETS[0].cron);
  const [pending, startTransition] = React.useTransition();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {reminders.map((reminder) => (
          <div key={reminder.id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{reminder.title}</p>
              <p className="text-muted-foreground text-xs">
                <code>{reminder.schedule_cron}</code> · {reminder.timezone}
                {reminder.next_run_at &&
                  ` · next ${new Date(reminder.next_run_at).toLocaleString("en-IN", {
                    timeZone: reminder.timezone,
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}`}
              </p>
            </div>
            <Badge variant="outline">{reminder.channel}</Badge>
            <Switch
              checked={reminder.active}
              aria-label={`Toggle ${reminder.title}`}
              onCheckedChange={(active) =>
                startTransition(async () => {
                  const r = await setReminderActive(reminder.id, active);
                  if (r?.error) toast.error(r.error);
                })
              }
            />
            <button
              type="button"
              aria-label="Delete reminder"
              onClick={() =>
                startTransition(async () => {
                  if (!confirm(`Delete reminder "${reminder.title}"?`)) return;
                  const r = await deleteReminder(reminder.id);
                  if (r?.error) toast.error(r.error);
                })
              }
              className="text-muted-foreground hover:text-bad transition-colors"
            >
              <Trash2Icon className="size-4" />
            </button>
          </div>
        ))}
        {reminders.length === 0 && (
          <p className="text-muted-foreground text-sm">No reminders yet.</p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="self-start">
            <PlusIcon className="size-4" /> New reminder
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New reminder</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            action={(formData) => {
              startTransition(async () => {
                const result = await createReminder(formData);
                if (result?.error) toast.error(result.error);
                else {
                  toast.success("Reminder created");
                  setOpen(false);
                }
              });
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rem-title">Title</Label>
              <Input id="rem-title" name="title" required autoFocus />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rem-body">Body (optional)</Label>
              <Input id="rem-body" name="body" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label>Channel</Label>
                <Select name="channel" defaultValue="telegram">
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="telegram">Telegram</SelectItem>
                    <SelectItem value="webpush">Web Push</SelectItem>
                    <SelectItem value="ntfy">ntfy</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Schedule</Label>
                <Select value={preset || "custom"} onValueChange={(v) => setPreset(v === "custom" ? "" : v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRESETS.map((p) => (
                      <SelectItem key={p.label} value={p.cron || "custom"}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="rem-cron">Cron expression</Label>
              <Input
                id="rem-cron"
                name="schedule_cron"
                required
                value={preset}
                onChange={(e) => setPreset(e.target.value)}
                placeholder="30 21 * * *"
              />
              <p className="text-muted-foreground text-xs">
                minute hour day-of-month month day-of-week — evaluated in your
                profile timezone.
              </p>
            </div>
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create reminder"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
