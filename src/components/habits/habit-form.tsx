"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { toast } from "sonner";

import { createHabit } from "@/app/(app)/habits/actions";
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

const SWATCHES = ["#7c79eb", "#4fb286", "#e0b04c", "#d1666f", "#5aa7d1", "#a06cd5"];

export function HabitFormDialog({
  goals,
  identities,
}: {
  goals: Array<{ id: string; title: string }>;
  identities: Array<{ id: string; statement: string }>;
}) {
  const [open, setOpen] = React.useState(false);
  const [color, setColor] = React.useState(SWATCHES[0]);
  const [pending, startTransition] = React.useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <PlusIcon className="size-4" /> New habit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New habit</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-3"
          action={(formData) => {
            startTransition(async () => {
              const result = await createHabit(formData);
              if (result?.error) toast.error(result.error);
              else {
                toast.success("Habit created");
                setOpen(false);
              }
            });
          }}
        >
          <input type="hidden" name="color" value={color} />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="habit-name">Name</Label>
            <Input id="habit-name" name="name" required autoFocus placeholder="Morning workout" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Cadence</Label>
              <Select name="cadence" defaultValue="daily">
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="habit-target">Target count</Label>
              <Input id="habit-target" name="target_count" type="number" min={1} max={50} defaultValue={1} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Linked goal</Label>
              <Select name="goal_id">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  {goals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Color</Label>
            <div className="flex gap-2">
              {SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Color ${swatch}`}
                  onClick={() => setColor(swatch)}
                  className="size-7 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    background: swatch,
                    borderColor: color === swatch ? "var(--foreground)" : "transparent",
                  }}
                />
              ))}
            </div>
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create habit"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
