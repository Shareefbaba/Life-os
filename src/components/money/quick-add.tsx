"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";

import { addTransaction } from "@/app/(app)/money/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "food", "groceries", "transport", "entertainment", "shopping",
  "health", "rent", "utilities", "subscriptions", "sip", "salary", "other",
];

/** The 10-second expense entry: amount → category → add. */
export function QuickAddTransaction({
  accounts,
}: {
  accounts: Array<{ id: string; name: string }>;
}) {
  const [direction, setDirection] = React.useState<"in" | "out">("out");
  const [pending, startTransition] = React.useTransition();
  const amountRef = React.useRef<HTMLInputElement>(null);

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      action={(formData) => {
        formData.set("direction", direction);
        startTransition(async () => {
          const result = await addTransaction(formData);
          if (result?.error) toast.error(result.error);
          else {
            toast.success(direction === "out" ? "Expense added" : "Income added");
            if (amountRef.current) {
              amountRef.current.value = "";
              amountRef.current.focus();
            }
          }
        });
      }}
    >
      <div className="flex overflow-hidden rounded-md border">
        {(["out", "in"] as const).map((dir) => (
          <button
            key={dir}
            type="button"
            onClick={() => setDirection(dir)}
            className={cn(
              "px-3 py-1.5 text-xs font-medium transition-colors",
              direction === dir
                ? dir === "out"
                  ? "bg-bad/15 text-bad"
                  : "bg-good/15 text-good"
                : "text-muted-foreground hover:bg-accent"
            )}
          >
            {dir === "out" ? "Expense" : "Income"}
          </button>
        ))}
      </div>
      <Input
        ref={amountRef}
        name="amount"
        type="number"
        step="0.01"
        min={0}
        placeholder="₹ amount"
        required
        className="w-28"
        aria-label="Amount in rupees"
      />
      <Select name="category" defaultValue="food">
        <SelectTrigger className="w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CATEGORIES.map((c) => (
            <SelectItem key={c} value={c}>
              {c}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select name="bucket" defaultValue="needs">
        <SelectTrigger className="w-28">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {["needs", "wants", "savings", "business", "personal", "investment"].map((b) => (
            <SelectItem key={b} value={b}>
              {b}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {accounts.length > 0 && (
        <Select name="account_id">
          <SelectTrigger className="w-32">
            <SelectValue placeholder="No account" />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <Input name="note" placeholder="note (optional)" className="w-36 flex-1" />
      <Button type="submit" size="icon" disabled={pending} aria-label="Add transaction">
        <PlusIcon className="size-4" />
      </Button>
    </form>
  );
}
