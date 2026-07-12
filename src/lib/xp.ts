/**
 * Gamification: XP accrues from real actions; levels follow a quadratic
 * curve so early levels feel fast and later ones stay meaningful.
 */

export const XP_VALUES = {
  task_low: 5,
  task_medium: 10,
  task_high: 15,
  task_urgent: 20,
  habit_completion: 5,
  wellbeing_entry: 5,
  journal_entry: 10,
  review_daily: 10,
  review_weekly: 25,
  review_monthly: 50,
  review_quarterly: 100,
  review_annual: 200,
} as const;

export type XpCounts = {
  tasksByPriority: Partial<Record<"low" | "medium" | "high" | "urgent", number>>;
  habitCompletions: number;
  wellbeingEntries: number;
  journalEntries: number;
  reviewsByLevel: Partial<
    Record<"daily" | "weekly" | "monthly" | "quarterly" | "annual", number>
  >;
};

export function computeXp(counts: XpCounts): number {
  let xp = 0;
  for (const [priority, n] of Object.entries(counts.tasksByPriority)) {
    xp += (XP_VALUES[`task_${priority}` as keyof typeof XP_VALUES] ?? 0) * (n ?? 0);
  }
  xp += XP_VALUES.habit_completion * counts.habitCompletions;
  xp += XP_VALUES.wellbeing_entry * counts.wellbeingEntries;
  xp += XP_VALUES.journal_entry * counts.journalEntries;
  for (const [level, n] of Object.entries(counts.reviewsByLevel)) {
    xp += (XP_VALUES[`review_${level}` as keyof typeof XP_VALUES] ?? 0) * (n ?? 0);
  }
  return xp;
}

/** Cumulative XP required to REACH level n (level 1 = 0). */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return 50 * (level - 1) * level; // L2=100, L3=300, L4=600, L5=1000…
}

export type LevelInfo = {
  level: number;
  xp: number;
  currentLevelXp: number; // XP into the current level
  nextLevelXp: number; // XP span of the current level
  progress: number; // 0..1 toward the next level
};

export function levelFromXp(xp: number): LevelInfo {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpForLevel(level + 1) <= safe) level += 1;
  const floor = xpForLevel(level);
  const ceil = xpForLevel(level + 1);
  return {
    level,
    xp: safe,
    currentLevelXp: safe - floor,
    nextLevelXp: ceil - floor,
    progress: (safe - floor) / (ceil - floor),
  };
}
