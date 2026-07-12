"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";

import { quickCaptureTask } from "@/app/(app)/tasks/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * Natural-language capture: "gym tomorrow 7am #health !high ~45m".
 * Ubiquitous fast entry — also embedded on the dashboard.
 */
export function QuickCapture() {
  const [pending, startTransition] = React.useTransition();
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <form
      className="flex gap-2"
      action={(formData) => {
        startTransition(async () => {
          const result = await quickCaptureTask(formData);
          if (result?.error) {
            toast.error(result.error);
          } else {
            if (inputRef.current) inputRef.current.value = "";
            const d = result?.parsed?.dueDate;
            toast.success(d ? `Task added for ${d}` : "Task added");
          }
        });
      }}
    >
      <Input
        ref={inputRef}
        name="input"
        placeholder='Quick add — try "gym tomorrow 7am #health !high"'
        autoComplete="off"
        aria-label="Quick capture task"
      />
      <Button type="submit" size="icon" disabled={pending} aria-label="Add task">
        <PlusIcon className="size-4" />
      </Button>
    </form>
  );
}
