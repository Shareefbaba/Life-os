import { isoDow } from "@/lib/dates";

/**
 * Correlation engine: pairwise Pearson correlations across all numeric
 * day-keyed series (mood, energy, sleep, steps, tasks done, screen time,
 * spend, habit completion, …), with minimum-sample guards so noise never
 * gets presented as insight.
 */

export type DailySeries = Map<string, number>; // date (YYYY-MM-DD) → value

export type SeriesMeta = {
  key: string;
  /** Human noun for plain-English sentences, e.g. "sleep", "your mood". */
  label: string;
  /** Verb phrasing for "more X" sentences; defaults to "more {label}". */
  higherIs?: string;
};

export const MIN_SAMPLES = 14;
/** |r| below this is indistinguishable from noise at our sample sizes. */
export const MIN_ABS_R = 0.25;

/** Pearson correlation coefficient. Returns null for degenerate inputs. */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return null;

  let sumX = 0, sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let cov = 0, varX = 0, varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    cov += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX === 0 || varY === 0) return null; // constant series correlate with nothing
  return cov / Math.sqrt(varX * varY);
}

/** Align two series on their shared dates. */
export function alignSeries(
  a: DailySeries,
  b: DailySeries
): { xs: number[]; ys: number[]; dates: string[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  const dates: string[] = [];
  for (const [date, x] of a) {
    const y = b.get(date);
    if (y !== undefined) {
      xs.push(x);
      ys.push(y);
      dates.push(date);
    }
  }
  return { xs, ys, dates };
}

export type Correlation = {
  a: string;
  b: string;
  r: number;
  n: number;
};

/**
 * All pairwise correlations with enough overlapping samples. Sorted by |r|
 * descending. Pairs below `minAbsR` are dropped (noise guard).
 */
export function pairwiseCorrelations(
  series: Map<string, DailySeries>,
  { minSamples = MIN_SAMPLES, minAbsR = MIN_ABS_R } = {}
): Correlation[] {
  const keys = [...series.keys()].sort();
  const out: Correlation[] = [];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const { xs, ys } = alignSeries(series.get(keys[i])!, series.get(keys[j])!);
      if (xs.length < minSamples) continue;
      const r = pearson(xs, ys);
      if (r === null || Math.abs(r) < minAbsR) continue;
      out.push({ a: keys[i], b: keys[j], r: Math.round(r * 100) / 100, n: xs.length });
    }
  }
  return out.sort((p, q) => Math.abs(q.r) - Math.abs(p.r));
}

/** Full matrix (including sub-threshold r) for the heatmap view. */
export function correlationMatrix(
  series: Map<string, DailySeries>,
  { minSamples = MIN_SAMPLES } = {}
): { keys: string[]; matrix: Array<Array<number | null>> } {
  const keys = [...series.keys()].sort();
  const matrix = keys.map((a, i) =>
    keys.map((b, j) => {
      if (i === j) return 1;
      const { xs, ys } = alignSeries(series.get(a)!, series.get(b)!);
      if (xs.length < minSamples) return null;
      return pearson(xs, ys);
    })
  );
  return { keys, matrix };
}

function strengthWord(absR: number): string {
  if (absR >= 0.7) return "strongly";
  if (absR >= 0.45) return "clearly";
  return "slightly";
}

/**
 * Plain-English sentence for a correlation, e.g.
 * "More sleep clearly goes with better mood (r=0.55, 61 days)."
 * Correlation ≠ causation, so phrasing stays observational.
 */
export function describeCorrelation(
  corr: Correlation,
  meta: Map<string, SeriesMeta>
): string {
  const a = meta.get(corr.a)?.label ?? corr.a.replaceAll("_", " ");
  const b = meta.get(corr.b)?.label ?? corr.b.replaceAll("_", " ");
  const strength = strengthWord(Math.abs(corr.r));
  const relation = corr.r > 0 ? `goes with more ${b}` : `goes with less ${b}`;
  return `More ${a} ${strength} ${relation} (r=${corr.r.toFixed(2)}, ${corr.n} days).`;
}

/** Average of a series per ISO weekday (1=Mon … 7=Sun). */
export function dayOfWeekAverages(
  series: DailySeries
): Array<{ dow: number; avg: number | null; n: number }> {
  const sums = new Map<number, { total: number; n: number }>();
  for (const [date, value] of series) {
    const dow = isoDow(date);
    const cur = sums.get(dow) ?? { total: 0, n: 0 };
    cur.total += value;
    cur.n += 1;
    sums.set(dow, cur);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const dow = i + 1;
    const entry = sums.get(dow);
    return {
      dow,
      avg: entry ? Math.round((entry.total / entry.n) * 100) / 100 : null,
      n: entry?.n ?? 0,
    };
  });
}

/** Least-squares line for the scatter trendline. */
export function linearRegression(
  xs: number[],
  ys: number[]
): { slope: number; intercept: number } | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return null;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let cov = 0, varX = 0;
  for (let i = 0; i < n; i++) {
    cov += (xs[i] - meanX) * (ys[i] - meanY);
    varX += (xs[i] - meanX) ** 2;
  }
  if (varX === 0) return null;
  const slope = cov / varX;
  return { slope, intercept: meanY - slope * meanX };
}
