"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Trash2Icon } from "lucide-react";
import { toast } from "sonner";

import { deleteJournalEntry } from "@/app/(app)/journal/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDayLong } from "@/lib/dates";

export function JournalEntryCard({
  id,
  date,
  body,
  mood,
}: {
  id: string;
  date: string;
  body: string;
  mood: number | null;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="text-muted-foreground font-medium">
          {formatDayLong(date)}
          {mood !== null && <span className="ml-2">· mood {mood}/9</span>}
        </CardTitle>
        <button
          type="button"
          aria-label="Delete entry"
          onClick={() => {
            if (!confirm("Delete this entry?")) return;
            void deleteJournalEntry(id).then((r) => {
              if (r?.error) toast.error(r.error);
            });
          }}
          className="text-muted-foreground hover:text-bad transition-colors"
        >
          <Trash2Icon className="size-4" />
        </button>
      </CardHeader>
      <CardContent className="text-sm [&_a]:text-primary [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_em]:italic [&_p]:my-1.5">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
      </CardContent>
    </Card>
  );
}
