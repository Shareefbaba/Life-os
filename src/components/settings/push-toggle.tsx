"use client";

import * as React from "react";
import { toast } from "sonner";

import {
  removePushSubscription,
  savePushSubscription,
} from "@/app/(app)/settings/notification-actions";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** Enable/disable Web Push for THIS browser. */
export function PushToggle({ vapidPublicKey }: { vapidPublicKey: string | null }) {
  const [supported, setSupported] = React.useState(false);
  const [enabled, setEnabled] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    setSupported(true);
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setEnabled(Boolean(sub)))
      .catch(() => {});
  }, []);

  const toggle = async (on: boolean) => {
    if (!vapidPublicKey) {
      toast.error("Server is missing VAPID keys (see .env.example)");
      return;
    }
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      if (on) {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          toast.error("Notification permission denied");
          return;
        }
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
        const result = await savePushSubscription(sub.toJSON());
        if (result?.error) throw new Error(result.error);
        setEnabled(true);
        toast.success("Push enabled on this device");
      } else {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await removePushSubscription(sub.endpoint);
          await sub.unsubscribe();
        }
        setEnabled(false);
        toast.success("Push disabled on this device");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Push setup failed");
    } finally {
      setBusy(false);
    }
  };

  if (!supported) {
    return (
      <p className="text-muted-foreground text-xs">
        Web Push isn&apos;t supported in this browser.
      </p>
    );
  }

  return (
    <div className="flex items-center justify-between">
      <Label htmlFor="push-toggle">Web Push on this device</Label>
      <Switch
        id="push-toggle"
        checked={enabled}
        disabled={busy}
        onCheckedChange={toggle}
      />
    </div>
  );
}
