import { describe, expect, it } from "vitest";

import {
  computeLifeScore,
  DEFAULT_LIFE_SCORE_WEIGHTS,
  sleepScore,
} from "@/lib/life-score";

const FULL_INPUTS = {
  habitCompletion: 1,
  taskExecution: 1,
  mood: 9,
  energy: 9,
  sleepHours: 8,
  budgetAdherence: 1,
};

describe("computeLifeScore", () => {
  it("is 100 on a perfect day and 0 on the worst day", () => {
    expect(computeLifeScore(FULL_INPUTS, DEFAULT_LIFE_SCORE_WEIGHTS)).toBe(100);
    expect(
      computeLifeScore(
        {
          habitCompletion: 0,
          taskExecution: 0,
          mood: 1,
          energy: 1,
          sleepHours: 0,
          budgetAdherence: 0,
        },
        DEFAULT_LIFE_SCORE_WEIGHTS
      )
    ).toBe(0);
  });

  it("renormalizes weights when components are missing", () => {
    // Only habits (0.25) and tasks (0.25) present, both at 50% → score 50.
    expect(
      computeLifeScore(
        {
          habitCompletion: 0.5,
          taskExecution: 0.5,
          mood: null,
          energy: null,
          sleepHours: null,
          budgetAdherence: null,
        },
        DEFAULT_LIFE_SCORE_WEIGHTS
      )
    ).toBe(50);
  });

  it("a missing budget component (pre-Phase-2) cannot drag the score down", () => {
    const withBudget = computeLifeScore(FULL_INPUTS, DEFAULT_LIFE_SCORE_WEIGHTS);
    const withoutBudget = computeLifeScore(
      { ...FULL_INPUTS, budgetAdherence: null },
      DEFAULT_LIFE_SCORE_WEIGHTS
    );
    expect(withoutBudget).toBe(withBudget);
  });

  it("returns null when nothing is tracked", () => {
    expect(
      computeLifeScore(
        {
          habitCompletion: null,
          taskExecution: null,
          mood: null,
          energy: null,
          sleepHours: null,
          budgetAdherence: null,
        },
        DEFAULT_LIFE_SCORE_WEIGHTS
      )
    ).toBeNull();
  });

  it("respects custom weights and falls back to defaults for gaps", () => {
    // All weight on mood: mood 5 → (5-1)/8 = 0.5
    const score = computeLifeScore(
      { ...FULL_INPUTS, mood: 5 },
      { habits: 0, tasks: 0, mood: 1, energy: 0, sleep: 0, budget: 0 }
    );
    expect(score).toBe(50);

    // Partial weights object merges over defaults without crashing
    expect(computeLifeScore(FULL_INPUTS, { mood: 0.5 })).toBe(100);
    expect(computeLifeScore(FULL_INPUTS, null)).toBe(100);
  });

  it("clamps out-of-range ratios", () => {
    expect(
      computeLifeScore(
        { ...FULL_INPUTS, habitCompletion: 1.4, taskExecution: -0.2 },
        DEFAULT_LIFE_SCORE_WEIGHTS
      )
    ).toBeLessThanOrEqual(100);
  });
});

describe("sleepScore", () => {
  it("peaks at 8 hours and falls off on both sides", () => {
    expect(sleepScore(8)).toBe(1);
    expect(sleepScore(6.5)).toBeCloseTo(0.7);
    expect(sleepScore(3)).toBe(0);
    expect(sleepScore(11)).toBeCloseTo(0.5);
    expect(sleepScore(14)).toBe(0);
  });
});
