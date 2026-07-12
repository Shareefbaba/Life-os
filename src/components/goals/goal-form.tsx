"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";

import { createGoal, createIdentity } from "@/app/(app)/goals/actions";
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
import { Textarea } from "@/components/ui/textarea";

type ParentOption = { id: string; title: string; level: string };
type IdentityOption = { id: string; statement: string };

export function GoalFormDialog({
  parents,
  identities,
}: {
  parents: ParentOption[];
  identities: IdentityOption[];
}) {
  const [open, setOpen] = React.useState(false);
  const [level, setLevel] = React.useState("year");
  const [pending, startTransition] = React.useTransition();

  const parentLevel = { year: null, quarter: "year", month: "quarter", week: "month" }[
    level
  ];
  const parentOptions = parents.filter((p) => p.level === parentLevel);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PlusIcon className="size-4" /> New goal
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New goal</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          action={(formData) => {
            startTransition(async () => {
              const result = await createGoal(formData);
              if (result?.error) toast.error(result.error);
              else {
                toast.success("Goal created");
                setOpen(false);
              }
            });
          }}
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="goal-title">Title</Label>
            <Input id="goal-title" name="title" required autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Level</Label>
              <Select name="level" value={level} onValueChange={setLevel}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="year">Year</SelectItem>
                  <SelectItem value="quarter">Quarter (OKR)</SelectItem>
                  <SelectItem value="month">Month</SelectItem>
                  <SelectItem value="week">Week</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Domain</Label>
              <Select name="domain">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="health">Health</SelectItem>
                  <SelectItem value="work">Work</SelectItem>
                  <SelectItem value="learning">Learning</SelectItem>
                  <SelectItem value="money">Money</SelectItem>
                  <SelectItem value="mind">Mind</SelectItem>
                  <SelectItem value="relationships">Relationships</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="goal-target">Target date</Label>
              <Input id="goal-target" name="target_date" type="date" />
            </div>
            {parentLevel && (
              <div className="flex flex-col gap-1.5">
                <Label>Parent ({parentLevel})</Label>
                <Select name="parent_goal_id">
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    {parentOptions.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {level === "year" && (
              <div className="flex flex-col gap-1.5">
                <Label>Identity</Label>
                <Select name="identity_id">
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    {identities.map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.statement}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="goal-objective">Objective (what does done look like?)</Label>
            <Textarea id="goal-objective" name="objective" rows={2} />
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create goal"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function IdentityForm() {
  const [pending, startTransition] = React.useTransition();
  const ref = React.useRef<HTMLInputElement>(null);
  return (
    <form
      className="flex gap-2"
      action={(formData) => {
        startTransition(async () => {
          const r = await createIdentity(formData);
          if (r?.error) toast.error(r.error);
          else if (ref.current) ref.current.value = "";
        });
      }}
    >
      <Input
        ref={ref}
        name="statement"
        placeholder='New identity — "I am a person who…"'
        aria-label="New identity statement"
      />
      <Button type="submit" variant="outline" disabled={pending}>
        Add
      </Button>
    </form>
  );
}
