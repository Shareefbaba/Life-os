"use client";

import * as React from "react";
import { SendIcon } from "lucide-react";
import { toast } from "sonner";

import {
  sendTestNotification,
  updateNotificationPrefs,
} from "@/app/(app)/settings/notification-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function NotificationsForm({
  telegramChatId,
  prefs,
  configured,
}: {
  telegramChatId: string | null;
  prefs: Record<string, unknown>;
  configured: string[];
}) {
  const [pending, startTransition] = React.useTransition();
  const [testing, setTesting] = React.useState<string | null>(null);

  const quiet = (prefs.quiet_hours ?? {}) as { start?: string; end?: string };

  const test = (channel: string) => {
    setTesting(channel);
    startTransition(async () => {
      const result = await sendTestNotification(channel);
      if (result.status === "sent") toast.success(`Test sent via ${channel}`);
      else toast.error(`${channel}: ${result.error}`);
      setTesting(null);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {["telegram", "webpush", "ntfy", "whatsapp", "email"].map((ch) => (
          <Badge key={ch} variant={configured.includes(ch) ? "good" : "outline"}>
            {ch}
            {configured.includes(ch) ? " ✓" : " — not configured"}
          </Badge>
        ))}
      </div>

      <form
        className="flex flex-col gap-3"
        action={(formData) => {
          startTransition(async () => {
            const result = await updateNotificationPrefs(formData);
            if (result?.error) toast.error(result.error);
            else toast.success("Notification settings saved");
          });
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tg-chat">Telegram chat ID</Label>
          <Input
            id="tg-chat"
            name="telegram_chat_id"
            defaultValue={telegramChatId ?? ""}
            placeholder="e.g. 123456789"
          />
          <p className="text-muted-foreground text-xs">
            Create a bot with @BotFather (token goes in <code>TELEGRAM_BOT_TOKEN</code>),
            message your bot once, then open{" "}
            <code>api.telegram.org/bot&lt;token&gt;/getUpdates</code> and copy{" "}
            <code>message.chat.id</code>.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quiet-start">Quiet hours start</Label>
            <Input
              id="quiet-start"
              name="quiet_start"
              type="time"
              defaultValue={quiet.start ?? ""}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="quiet-end">Quiet hours end</Label>
            <Input
              id="quiet-end"
              name="quiet_end"
              type="time"
              defaultValue={quiet.end ?? ""}
            />
          </div>
        </div>
        <p className="text-muted-foreground -mt-2 text-xs">
          Reminders due inside the window are delivered when it ends.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="wa-number">WhatsApp number (E.164)</Label>
            <Input
              id="wa-number"
              name="whatsapp_number"
              defaultValue={(prefs.whatsapp_number as string) ?? ""}
              placeholder="+919876543210"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ntfy-topic">ntfy topic override</Label>
            <Input
              id="ntfy-topic"
              name="ntfy_topic"
              defaultValue={(prefs.ntfy_topic as string) ?? ""}
              placeholder="long-random-topic"
            />
          </div>
        </div>

        <Button type="submit" disabled={pending} className="self-start">
          {pending && !testing ? "Saving…" : "Save notification settings"}
        </Button>
      </form>

      <div className="flex flex-col gap-1.5">
        <Label>Send test reminder</Label>
        <div className="flex flex-wrap gap-2">
          {configured.map((ch) => (
            <Button
              key={ch}
              variant="outline"
              size="sm"
              disabled={pending}
              onClick={() => test(ch)}
            >
              <SendIcon className="size-3.5" />
              {testing === ch ? "Sending…" : ch}
            </Button>
          ))}
          {configured.length === 0 && (
            <p className="text-muted-foreground text-xs">
              No channels configured — set the env vars in <code>.env.example</code>.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
