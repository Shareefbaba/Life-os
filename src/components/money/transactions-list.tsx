"use client";

import { ArrowDownLeftIcon, ArrowUpRightIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { deleteTransaction } from "@/app/(app)/money/actions";
import { Badge } from "@/components/ui/badge";
import { formatDay } from "@/lib/dates";
import { formatINR } from "@/lib/utils";
import type { Tables } from "@/lib/database.types";

export function TransactionsList({ transactions }: { transactions: Tables<"transactions">[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      {transactions.map((txn) => (
        <div key={txn.id} className="group flex items-center gap-3 rounded-lg border px-3 py-2">
          {txn.direction === "in" ? (
            <ArrowDownLeftIcon className="text-good size-4 shrink-0" />
          ) : (
            <ArrowUpRightIcon className="text-bad size-4 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm">
              {txn.category}
              {txn.note ? <span className="text-muted-foreground"> · {txn.note}</span> : ""}
            </p>
            <p className="text-muted-foreground text-xs">{formatDay(txn.occurred_on)}</p>
          </div>
          <Badge variant="outline">{txn.bucket}</Badge>
          <span
            className={`text-sm font-medium tabular-nums ${
              txn.direction === "in" ? "text-good" : ""
            }`}
          >
            {txn.direction === "in" ? "+" : "−"}
            {formatINR(Number(txn.amount))}
          </span>
          <button
            type="button"
            aria-label="Delete transaction"
            onClick={() => {
              void deleteTransaction(txn.id).then((r) => {
                if (r?.error) toast.error(r.error);
              });
            }}
            className="text-muted-foreground hover:text-bad opacity-0 transition-opacity group-hover:opacity-100"
          >
            <Trash2Icon className="size-4" />
          </button>
        </div>
      ))}
      {transactions.length === 0 && (
        <p className="text-muted-foreground py-4 text-center text-sm">
          No transactions yet — quick-add one above.
        </p>
      )}
    </div>
  );
}
