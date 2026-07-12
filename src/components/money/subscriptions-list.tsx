"use client";

import * as React from "react";
import { CheckIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import {
  createSubscription,
  deleteSubscription,
  markSubscriptionPaid,
} from "@/app/(app)/money/actions";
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
import { formatINR } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

export function SubscriptionsList({
  subscriptions,
  today,
}: {
  subscriptions: Tables<"subscriptions">[];
  today: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const soon = (due: string | null) => {
    if (!due) return null;
    const days = Math.round(
      (new Date(due + "T12:00Z").getTime() - new Date(today + "T12:00Z").getTime()) / 86_400_000
    );
    return days;
  };

  return (
    <div className="flex flex-col gap-2">
      {subscriptions.map((sub) => {
        const days = soon(sub.next_due);
        return (
          <div key={sub.id} className="flex items-center gap-3 rounded-lg border px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{sub.name}</p>
              <p className="text-muted-foreground text-xs">
                {formatINR(Number(sub.amount))} / {sub.cadence}
                {sub.category ? ` · ${sub.category}` : ""}
              </p>
            </div>
            {days !== null && (
              <Badge variant={days < 0 ? "bad" : days <= 7 ? "warn" : "secondary"}>
                {days < 0
                  ? `overdue ${-days}d`
                  : days === 0
                    ? "due today"
                    : `due in ${days}d`}
              </Badge>
            )}
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await markSubscriptionPaid(sub.id);
                  if (r?.error) toast.error(r.error);
                  else toast.success(`${sub.name} logged & rolled forward`);
                })
              }
            >
              <CheckIcon className="size-3.5" /> Paid
            </Button>
            <button
              type="button"
              aria-label={`Delete ${sub.name}`}
              onClick={() =>
                startTransition(async () => {
                  if (!confirm(`Delete subscription "${sub.name}"?`)) return;
                  const r = await deleteSubscription(sub.id);
                  if (r?.error) toast.error(r.error);
                })
              }
              className="text-muted-foreground hover:text-bad transition-colors"
            >
              <Trash2Icon className="size-4" />
            </button>
          </div>
        );
      })}
      {subscriptions.length === 0 && (
        <p className="text-muted-foreground text-sm">No subscriptions tracked yet.</p>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="self-start">
            <PlusIcon className="size-4" /> Track subscription
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Track a subscription</DialogTitle>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            action={(formData) => {
              startTransition(async () => {
                const result = await createSubscription(formData);
                if (result?.error) toast.error(result.error);
                else {
                  toast.success("Subscription added");
                  setOpen(false);
                }
              });
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sub-name">Name</Label>
              <Input id="sub-name" name="name" required autoFocus placeholder="Netflix" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sub-amount">Amount (₹)</Label>
                <Input id="sub-amount" name="amount" type="number" step="0.01" min={0} required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Cadence</Label>
                <Select name="cadence" defaultValue="monthly">
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sub-due">Next due</Label>
                <Input id="sub-due" name="next_due" type="date" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sub-cat">Category</Label>
                <Input id="sub-cat" name="category" placeholder="entertainment" />
              </div>
            </div>
            <Button type="submit" disabled={pending}>
              {pending ? "Adding…" : "Add subscription"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
