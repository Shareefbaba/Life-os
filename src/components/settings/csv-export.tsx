"use client";

import * as React from "react";
import { DownloadIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const TABLES = [
  "tasks", "goals", "habits", "habit_logs", "wellbeing_logs", "transactions",
  "accounts", "subscriptions", "learning_items", "journal_entries", "reviews",
  "metrics_daily", "reminders",
];

export function CsvExport() {
  const [table, setTable] = React.useState("tasks");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={table} onValueChange={setTable}>
        <SelectTrigger className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {TABLES.map((t) => (
            <SelectItem key={t} value={t}>
              {t}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button asChild variant="outline">
        <a href={`/settings/export?format=csv&table=${table}`} download>
          <DownloadIcon className="size-4" /> CSV
        </a>
      </Button>
    </div>
  );
}
