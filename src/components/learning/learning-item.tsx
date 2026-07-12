"use client";

import * as React from "react";
import {
  BookOpenIcon,
  FileTextIcon,
  GraduationCapIcon,
  MicIcon,
  PlusIcon,
  Trash2Icon,
  VideoIcon,
} from "lucide-react";
import { toast } from "sonner";

import {
  addTakeaway,
  deleteLearningItem,
  updateLearningProgress,
} from "@/app/(app)/learning/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import type { Tables } from "@/lib/database.types";

const TYPE_ICON = {
  book: BookOpenIcon,
  course: GraduationCapIcon,
  article: FileTextIcon,
  podcast: MicIcon,
  video: VideoIcon,
} as const;

export function LearningItemCard({
  item,
  goalTitle,
}: {
  item: Tables<"learning_items">;
  goalTitle: string | null;
}) {
  const [progress, setProgress] = React.useState(item.progress);
  const [, startTransition] = React.useTransition();
  const takeawayRef = React.useRef<HTMLInputElement>(null);
  const Icon = TYPE_ICON[item.type as keyof typeof TYPE_ICON] ?? BookOpenIcon;

  return (
    <Card>
      <CardHeader className="flex-row items-center gap-3">
        <Icon className="text-muted-foreground size-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <CardTitle className="truncate">{item.title}</CardTitle>
          <p className="text-muted-foreground text-xs">
            {item.type}
            {goalTitle ? ` · → ${goalTitle}` : ""}
          </p>
        </div>
        <Badge
          variant={
            item.status === "done"
              ? "good"
              : item.status === "in_progress"
                ? "secondary"
                : item.status === "abandoned"
                  ? "bad"
                  : "outline"
          }
        >
          {item.status.replace("_", " ")}
        </Badge>
        <button
          type="button"
          aria-label={`Delete ${item.title}`}
          onClick={() =>
            startTransition(async () => {
              if (!confirm(`Delete "${item.title}"?`)) return;
              const r = await deleteLearningItem(item.id);
              if (r?.error) toast.error(r.error);
            })
          }
          className="text-muted-foreground hover:text-bad transition-colors"
        >
          <Trash2Icon className="size-4" />
        </button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Slider
            value={[progress]}
            min={0}
            max={100}
            step={5}
            onValueChange={([v]) => setProgress(v)}
            onValueCommit={([v]) =>
              startTransition(async () => {
                const r = await updateLearningProgress(item.id, v);
                if (r?.error) toast.error(r.error);
              })
            }
            aria-label="Progress"
            className="flex-1"
          />
          <span className="text-muted-foreground w-10 text-right text-xs tabular-nums">
            {progress}%
          </span>
        </div>

        {item.takeaways.length > 0 && (
          <ul className="flex flex-col gap-1 text-sm">
            {item.takeaways.map((t, i) => (
              <li key={i} className="text-muted-foreground flex gap-2">
                <span className="text-primary">→</span>
                {t}
              </li>
            ))}
          </ul>
        )}

        <form
          className="flex gap-2"
          action={(formData) => {
            startTransition(async () => {
              const r = await addTakeaway(formData);
              if (r?.error) toast.error(r.error);
              else if (takeawayRef.current) takeawayRef.current.value = "";
            });
          }}
        >
          <input type="hidden" name="id" value={item.id} />
          <Input
            ref={takeawayRef}
            name="takeaway"
            placeholder="Key takeaway…"
            className="h-8 text-xs"
          />
          <Button type="submit" size="sm" variant="ghost" aria-label="Add takeaway">
            <PlusIcon className="size-3.5" />
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
