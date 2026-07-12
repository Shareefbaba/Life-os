"use client";

import * as React from "react";
import { toast } from "sonner";

import { updateProfile } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileForm({
  displayName,
  timezone,
  email,
}: {
  displayName: string | null;
  timezone: string;
  email: string;
}) {
  const [pending, startTransition] = React.useTransition();

  return (
    <form
      className="flex flex-col gap-3"
      action={(formData) => {
        startTransition(async () => {
          const result = await updateProfile(formData);
          if (result?.error) toast.error(result.error);
          else toast.success("Profile updated");
        });
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label>Email</Label>
        <Input value={email} disabled />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="display_name">Display name</Label>
        <Input id="display_name" name="display_name" defaultValue={displayName ?? ""} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="timezone">Timezone (IANA)</Label>
        <Input id="timezone" name="timezone" defaultValue={timezone} placeholder="Asia/Kolkata" />
        <p className="text-muted-foreground text-xs">
          All &ldquo;today&rdquo;, streak, and due-date logic uses this timezone.
        </p>
      </div>
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}
