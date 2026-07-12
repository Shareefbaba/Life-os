/**
 * Life Score (0–100): weighted blend of today's signals. Weights live in
 * profiles.life_score_weights (jsonb) and are editable in Settings; the SQL
 * default must mirror DEFAULT_LIFE_SCORE_WEIGHTS below.
 *
 * Components missing today (e.g. no wellbeing entry yet, or budget before the
 * finances module ships in Phase 2) are dropped and the remaining weights are
 * renormalized, so the gauge always reflects what's actually being tracked.
 */

export type LifeScoreWeights = {
  habits: number;
  tasks: number;
  mood: number;
  energy: number;
  sleep: number;
  budget: number;
};

export const DEFAULT_LIFE_SCORE_WEIGHTS: LifeScoreWeights = {
  habits: 0.25,
  tasks: 0.25,
  mood: 0.15,
  energy: 0.1,
  sleep: 0.15,
  budget: 0.1,
};

export type LifeScoreInputs = {
  /** Fraction of today's due habits completed, 0–1. */
  habitCompletion: number | null;
  /** Fraction of today's tasks completed, 0–1. */
  taskExecution: number | null;
  /** Mood 1–9. */
  mood: number | null;
  /** Energy 1–9. */
  energy: number | null;
  /** Hours slept last night. */
  sleepHours: number | null;
  /** Budget adherence 0–1 (null until the finances module ships). */
  budgetAdherence: number | null;
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** 8h is ideal; linear falloff to 0 at 3h below / 6h above. */
export function sleepScore(hours: number): number {
  if (hours <= 8) return clamp01(1 - (8 - hours) / 5);
  return clamp01(1 - (hours - 8) / 6);
}

const scale19 = (v: number) => clamp01((v - 1) / 8);

export function computeLifeScore(
  inputs: LifeScoreInputs,
  weights: Partial<LifeScoreWeights> | null | undefined
): number | null {
  const w: LifeScoreWeights = { ...DEFAULT_LIFE_SCORE_WEIGHTS, ...(weights ?? {}) };

  const components: Array<[number, number | null]> = [
    [w.habits, inputs.habitCompletion === null ? null : clamp01(inputs.habitCompletion)],
    [w.tasks, inputs.taskExecution === null ? null : clamp01(inputs.taskExecution)],
    [w.mood, inputs.mood === null ? null : scale19(inputs.mood)],
    [w.energy, inputs.energy === null ? null : scale19(inputs.energy)],
    [w.sleep, inputs.sleepHours === null ? null : sleepScore(inputs.sleepHours)],
    [w.budget, inputs.budgetAdherence === null ? null : clamp01(inputs.budgetAdherence)],
  ];

  let weightSum = 0;
  let total = 0;
  for (const [weight, value] of components) {
    if (value === null || weight <= 0) continue;
    weightSum += weight;
    total += weight * value;
  }

  if (weightSum === 0) return null;
  return Math.round((total / weightSum) * 100);
}
