"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { SparklesIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/** Generate + display the AI narrative for weekly and higher reviews. */
export function AiSummaryPanel({
  level,
  periodStart,
  periodEnd,
  summary,
}: {
  level: "weekly" | "monthly" | "quarterly" | "annual";
  periodStart: string;
  periodEnd: string;
  summary: string | null;
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [local, setLocal] = React.useState(summary);

  const generate = async () => {
    setPending(true);
    try {
      const res = await fetch("/api/reviews/ai-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level, period_start: periodStart, period_end: periodEnd }),
      });
      const data = (await res.json()) as { summary?: string; error?: string };
      if (!res.ok || !data.summary) {
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      setLocal(data.summary);
      toast.success("AI summary generated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="bg-accent/30 flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <SparklesIcon className="text-primary size-4" /> AI summary
        </h3>
        <Button size="sm" variant="outline" disabled={pending} onClick={generate}>
          {pending
            ? "Reading your period…"
            : local
              ? "Regenerate"
              : "Generate summary"}
        </Button>
      </div>
      {local ? (
        <div className="text-sm [&_h3]:mt-2 [&_h3]:text-sm [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_p]:my-1.5 [&_strong]:font-semibold">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{local}</ReactMarkdown>
        </div>
      ) : (
        <p className="text-muted-foreground text-xs">
          A narrative of the period plus three concrete recommendations,
          synthesized from your tasks, habits, wellbeing, money, learning, and
          the reviews one level below. Requires <code>ANTHROPIC_API_KEY</code>.
        </p>
      )}
    </div>
  );
}
