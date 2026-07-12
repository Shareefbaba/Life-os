import { describe, expect, it } from "vitest";

import { computeXp, levelFromXp, xpForLevel } from "@/lib/xp";

describe("computeXp", () => {
  it("sums all sources with their weights", () => {
    const xp = computeXp({
      tasksByPriority: { low: 2, medium: 3, high: 1, urgent: 1 },
      habitCompletions: 10,
      wellbeingEntries: 4,
      journalEntries: 2,
      reviewsByLevel: { daily: 5, weekly: 2 },
    });
    // 2*5 + 3*10 + 15 + 20 + 10*5 + 4*5 + 2*10 + 5*10 + 2*25 = 265
    expect(xp).toBe(265);
  });

  it("is zero for a fresh account", () => {
    expect(
      computeXp({
        tasksByPriority: {},
        habitCompletions: 0,
        wellbeingEntries: 0,
        journalEntries: 0,
        reviewsByLevel: {},
      })
    ).toBe(0);
  });
});

describe("levels", () => {
  it("has a quadratic cumulative curve", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(xpForLevel(4)).toBe(600);
  });

  it("maps XP to level with progress", () => {
    expect(levelFromXp(0)).toMatchObject({ level: 1, progress: 0 });
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
    const info = levelFromXp(200); // halfway L2 (100) → L3 (300)
    expect(info).toMatchObject({ level: 2, currentLevelXp: 100, nextLevelXp: 200 });
    expect(info.progress).toBeCloseTo(0.5);
  });

  it("guards negative and fractional input", () => {
    expect(levelFromXp(-50).level).toBe(1);
    expect(levelFromXp(100.9).xp).toBe(100);
  });
});
