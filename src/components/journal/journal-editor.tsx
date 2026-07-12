"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";

import { saveJournalEntry } from "@/app/(app)/journal/actions";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const PROMPTS = [
  "What made today meaningful?",
  "What drained you today, and was it worth it?",
  "What did you learn today?",
  "What are you grateful for right now?",
  "What would make tomorrow a win?",
];

export function JournalEditor({ date }: { date: string }) {
  const [body, setBody] = React.useState("");
  const [pending, startTransition] = React.useTransition();
  const prompt = PROMPTS[new Date(date).getDate() % PROMPTS.length];

  return (
    <form
      className="flex flex-col gap-3"
      action={(formData) => {
        startTransition(async () => {
          const result = await saveJournalEntry(formData);
          if (result?.error) toast.error(result.error);
          else {
            setBody("");
            toast.success("Entry saved");
          }
        });
      }}
    >
      <input type="hidden" name="date" value={date} />
      <Tabs defaultValue="write">
        <TabsList>
          <TabsTrigger value="write">Write</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>
        <TabsContent value="write">
          <Textarea
            name="body_md"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            placeholder={`${prompt}\n\nMarkdown supported.`}
          />
        </TabsContent>
        <TabsContent value="preview">
          <input type="hidden" name="body_md" value={body} />
          <div className="prose-sm min-h-32 max-w-none rounded-md border px-3 py-2 text-sm [&_a]:text-primary [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-semibold [&_em]:italic [&_p]:my-1.5">
            {body ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{body}</ReactMarkdown>
            ) : (
              <p className="text-muted-foreground">Nothing to preview yet.</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
      <Button type="submit" disabled={pending} className="self-end">
        {pending ? "Saving…" : "Save entry"}
      </Button>
    </form>
  );
}
