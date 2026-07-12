import { describe, expect, it } from "vitest";

import {
  alignSeries,
  correlationMatrix,
  dayOfWeekAverages,
  describeCorrelation,
  linearRegression,
  pairwiseCorrelations,
  pearson,
} from "@/lib/correlations";

const series = (entries: Array<[string, number]>) => new Map(entries);

function dates(n: number, start = 1): string[] {
  return Array.from({ length: n }, (_, i) => {
    const day = start + i;
    const month = Math.floor((day - 1) / 28) + 1;
    return `2026-${String(month).padStart(2, "0")}-${String(((day - 1) % 28) + 1).padStart(2, "0")}`;
  });
}

describe("pearson", () => {
  it("is 1 for perfectly linear data and -1 for inverse", () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1);
  });

  it("is ~0 for orthogonal data", () => {
    const r = pearson([1, 2, 3, 4, 5, 6, 7, 8], [1, -1, 1, -1, 1, -1, 1, -1]);
    expect(Math.abs(r!)).toBeLessThan(0.3);
  });

  it("guards degenerate inputs", () => {
    expect(pearson([], [])).toBeNull();
    expect(pearson([1], [1])).toBeNull();
    expect(pearson([3, 3, 3], [1, 2, 3])).toBeNull(); // zero variance
  });

  it("matches a hand-computed value", () => {
    // xs=[1,2,3,4,5], ys=[2,1,4,3,5] → r = 0.8
    expect(pearson([1, 2, 3, 4, 5], [2, 1, 4, 3, 5])).toBeCloseTo(0.8);
  });
});

describe("alignSeries", () => {
  it("keeps only shared dates", () => {
    const a = series([["2026-01-01", 1], ["2026-01-02", 2], ["2026-01-03", 3]]);
    const b = series([["2026-01-02", 20], ["2026-01-03", 30], ["2026-01-04", 40]]);
    const { xs, ys, dates: shared } = alignSeries(a, b);
    expect(shared).toEqual(["2026-01-02", "2026-01-03"]);
    expect(xs).toEqual([2, 3]);
    expect(ys).toEqual([20, 30]);
  });
});

describe("pairwiseCorrelations", () => {
  it("finds correlated pairs and enforces the minimum-sample guard", () => {
    const ds = dates(30);
    const sleep = series(ds.map((d, i) => [d, 6 + (i % 3)]));
    const mood = series(ds.map((d, i) => [d, 3 + (i % 3) * 2]));
    const short = series(ds.slice(0, 5).map((d, i) => [d, i]));

    const all = new Map([
      ["sleep", sleep],
      ["mood", mood],
      ["short", short],
    ]);
    const results = pairwiseCorrelations(all);

    expect(results).toHaveLength(1); // "short" excluded: only 5 samples
    expect(results[0]).toMatchObject({ a: "mood", b: "sleep", n: 30 });
    expect(results[0].r).toBeCloseTo(1);
  });

  it("drops sub-threshold correlations as noise", () => {
    const ds = dates(40);
    // deterministic pseudo-noise, decorrelated
    const a = series(ds.map((d, i) => [d, Math.sin(i * 7.13) * 10]));
    const b = series(ds.map((d, i) => [d, Math.cos(i * 3.71) * 10]));
    const results = pairwiseCorrelations(new Map([["a", a], ["b", b]]));
    expect(results).toHaveLength(0);
  });

  it("sorts by |r| descending", () => {
    const ds = dates(20);
    const x = series(ds.map((d, i) => [d, i]));
    const strong = series(ds.map((d, i) => [d, -i]));
    const weak = series(ds.map((d, i) => [d, i + Math.sin(i * 5) * 12]));
    const results = pairwiseCorrelations(
      new Map([["x", x], ["strong", strong], ["weak", weak]])
    );
    expect(Math.abs(results[0].r)).toBeGreaterThanOrEqual(Math.abs(results[1].r));
    expect(results[0].a).toBe("strong");
  });
});

describe("correlationMatrix", () => {
  it("has a unit diagonal and nulls where samples are insufficient", () => {
    const ds = dates(20);
    const a = series(ds.map((d, i) => [d, i]));
    const b = series(ds.map((d, i) => [d, i * 2]));
    const sparse = series(ds.slice(0, 3).map((d, i) => [d, i]));
    const { keys, matrix } = correlationMatrix(
      new Map([["a", a], ["b", b], ["sparse", sparse]])
    );
    expect(keys).toEqual(["a", "b", "sparse"]);
    expect(matrix[0][0]).toBe(1);
    expect(matrix[0][1]).toBeCloseTo(1);
    expect(matrix[0][2]).toBeNull();
    expect(matrix[1][0]).toBeCloseTo(matrix[0][1]!);
  });
});

describe("describeCorrelation", () => {
  const meta = new Map([
    ["sleep_hours", { key: "sleep_hours", label: "sleep" }],
    ["mood", { key: "mood", label: "good mood" }],
  ]);

  it("phrases positive and negative relationships", () => {
    expect(
      describeCorrelation({ a: "sleep_hours", b: "mood", r: 0.55, n: 61 }, meta)
    ).toBe("More sleep clearly goes with more good mood (r=0.55, 61 days).");
    expect(
      describeCorrelation({ a: "sleep_hours", b: "mood", r: -0.8, n: 30 }, meta)
    ).toBe("More sleep strongly goes with less good mood (r=-0.80, 30 days).");
    expect(
      describeCorrelation({ a: "screen_time", b: "mood", r: 0.3, n: 20 }, new Map())
    ).toContain("slightly");
  });
});

describe("dayOfWeekAverages", () => {
  it("averages per ISO weekday with counts", () => {
    // 2026-07-06 is a Monday
    const s = series([
      ["2026-07-06", 4],
      ["2026-07-13", 6], // two Mondays → avg 5
      ["2026-07-07", 9], // one Tuesday
    ]);
    const rows = dayOfWeekAverages(s);
    expect(rows[0]).toEqual({ dow: 1, avg: 5, n: 2 });
    expect(rows[1]).toEqual({ dow: 2, avg: 9, n: 1 });
    expect(rows[6]).toEqual({ dow: 7, avg: null, n: 0 });
  });
});

describe("linearRegression", () => {
  it("recovers slope and intercept", () => {
    const fit = linearRegression([1, 2, 3, 4], [3, 5, 7, 9]); // y = 2x + 1
    expect(fit!.slope).toBeCloseTo(2);
    expect(fit!.intercept).toBeCloseTo(1);
    expect(linearRegression([2, 2], [1, 5])).toBeNull();
  });
});
