import { describe, expect, it } from "vitest";

import { computeDailyStreak, computeWeeklyStreak } from "@/lib/streaks";

const log = (date: string, count = 1) => ({ date, count });

// 2026-07-12 is a Sunday; the week is 2026-07-06 (Mon) … 2026-07-12 (Sun).
const TODAY = "2026-07-12";

describe("computeDailyStreak", () => {
  it("returns zeros with no logs", () => {
    expect(computeDailyStreak([], TODAY)).toEqual({ current: 0, longest: 0 });
  });

  it("counts consecutive days ending today", () => {
    const logs = ["2026-07-10", "2026-07-11", "2026-07-12"].map((d) => log(d));
    expect(computeDailyStreak(logs, TODAY)).toEqual({ current: 3, longest: 3 });
  });

  it("does not break the streak when today is still unlogged", () => {
    const logs = ["2026-07-10", "2026-07-11"].map((d) => log(d));
    expect(computeDailyStreak(logs, TODAY).current).toBe(2);
  });

  it("breaks the streak after a missed day", () => {
    const logs = ["2026-07-09", "2026-07-10", "2026-07-12"].map((d) => log(d));
    // yesterday (07-11) missing → current run is just today
    expect(computeDailyStreak(logs, TODAY)).toEqual({ current: 1, longest: 2 });
  });

  it("tracks the longest historical run separately", () => {
    const logs = [
      "2026-06-01", "2026-06-02", "2026-06-03", "2026-06-04", "2026-06-05",
      "2026-07-11", "2026-07-12",
    ].map((d) => log(d));
    expect(computeDailyStreak(logs, TODAY)).toEqual({ current: 2, longest: 5 });
  });

  it("only counts days meeting the target count", () => {
    const logs = [log("2026-07-11", 2), log("2026-07-12", 1)];
    expect(computeDailyStreak(logs, TODAY, 2)).toEqual({ current: 1, longest: 1 });
  });
});

describe("computeWeeklyStreak", () => {
  it("sums counts across the week against the target", () => {
    // target 3/week: two logs this week + one = met
    const logs = [
      log("2026-07-06"), log("2026-07-08"), log("2026-07-10"),
      log("2026-06-29"), log("2026-07-01"), log("2026-07-03"),
    ];
    expect(computeWeeklyStreak(logs, TODAY, 3)).toEqual({ current: 2, longest: 2 });
  });

  it("does not break the streak while the current week is in progress", () => {
    // last week met with two logs; this week has nothing yet → streak holds
    const logs = [log("2026-06-29"), log("2026-06-30")];
    expect(computeWeeklyStreak(logs, TODAY, 2)).toEqual({ current: 1, longest: 1 });

    // last week below target → no streak
    const unmetLastWeek = [log("2026-07-01", 1)];
    expect(computeWeeklyStreak(unmetLastWeek, TODAY, 2).current).toBe(0);
  });

  it("breaks after a missed week", () => {
    const logs = [log("2026-06-15"), log("2026-07-06")]; // gap week of 06-22
    expect(computeWeeklyStreak(logs, TODAY, 1)).toEqual({ current: 1, longest: 1 });
  });
});
