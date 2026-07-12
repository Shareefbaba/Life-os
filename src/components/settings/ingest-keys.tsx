"use client";

import * as React from "react";
import { CopyIcon, KeyRoundIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { createDeviceKey, deleteDeviceKey } from "@/app/(app)/settings/ingest-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export type DeviceKey = {
  id: string;
  label: string;
  created_at: string;
  last_used_at: string | null;
};

export function IngestKeys({ keys }: { keys: DeviceKey[] }) {
  const [freshKey, setFreshKey] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();
  const labelRef = React.useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {keys.map((key) => (
          <div key={key.id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
            <KeyRoundIcon className="text-muted-foreground size-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{key.label}</p>
              <p className="text-muted-foreground text-xs">
                created {key.created_at.slice(0, 10)} · last used{" "}
                {key.last_used_at ? key.last_used_at.slice(0, 16).replace("T", " ") : "never"}
              </p>
            </div>
            <button
              type="button"
              aria-label={`Delete key ${key.label}`}
              onClick={() =>
                startTransition(async () => {
                  if (!confirm(`Delete key "${key.label}"? Devices using it stop working.`)) return;
                  const r = await deleteDeviceKey(key.id);
                  if (r?.error) toast.error(r.error);
                })
              }
              className="text-muted-foreground hover:text-bad transition-colors"
            >
              <Trash2Icon className="size-4" />
            </button>
          </div>
        ))}
        {keys.length === 0 && (
          <p className="text-muted-foreground text-sm">
            No device keys yet — create one for Tasker below.
          </p>
        )}
      </div>

      <form
        className="flex gap-2"
        action={(formData) => {
          startTransition(async () => {
            const result = await createDeviceKey(formData);
            if (result?.error) toast.error(result.error);
            else if (result.plaintext) {
              setFreshKey(result.plaintext);
              if (labelRef.current) labelRef.current.value = "";
            }
          });
        }}
      >
        <Input ref={labelRef} name="label" placeholder="Key label, e.g. pixel-tasker" required />
        <Button type="submit" variant="outline" disabled={pending}>
          Generate key
        </Button>
      </form>

      <Dialog open={freshKey !== null} onOpenChange={(open) => !open && setFreshKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Copy your new API key</DialogTitle>
            <DialogDescription>
              This is shown ONCE — only a hash is stored. Paste it into
              Tasker&apos;s X-API-Key header.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <code className="bg-muted min-w-0 flex-1 truncate rounded-md px-3 py-2 text-xs">
              {freshKey}
            </code>
            <Button
              size="icon"
              variant="outline"
              aria-label="Copy key"
              onClick={() => {
                void navigator.clipboard.writeText(freshKey ?? "");
                toast.success("Copied");
              }}
            >
              <CopyIcon className="size-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
