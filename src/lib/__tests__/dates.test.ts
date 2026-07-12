import { describe, expect, it } from "vitest";

import {
  addDaysStr,
  dateRange,
  diffDays,
  isoDow,
  quarterOf,
  todayInTz,
  weekStartStr,
} from "@/lib/dates";

describe("todayInTz", () => {
  it("computes the day in the user's timezone, not the server's", () => {
    // 2026-07-11 20:00 UTC = 2026-07-12 01:30 IST
    const now = new Date("2026-07-11T20:00:00Z");
    expect(todayInTz("Asia/Kolkata", now)).toBe("2026-07-12");
    expect(todayInTz("UTC", now)).toBe("2026-07-11");
    expect(todayInTz("America/Los_Angeles", now)).toBe("2026-07-11");
  });

  it("handles the midnight boundary in IST", () => {
    // 18:29 UTC = 23:59 IST, 18:30 UTC = 00:00 IST next day
    expect(todayInTz("Asia/Kolkata", new Date("2026-03-01T18:29:00Z"))).toBe("2026-03-01");
    expect(todayInTz("Asia/Kolkata", new Date("2026-03-01T18:30:00Z"))).toBe("2026-03-02");
  });
});

describe("date string arithmetic", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDaysStr("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysStr("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysStr("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysStr("2024-03-01", -1)).toBe("2024-02-29"); // leap year
  });

  it("computes signed day differences", () => {
    expect(diffDays("2026-07-01", "2026-07-12")).toBe(11);
    expect(diffDays("2026-07-12", "2026-07-01")).toBe(-11);
  });

  it("knows ISO weekdays and week starts (Monday)", () => {
    expect(isoDow("2026-07-12")).toBe(7); // Sunday
    expect(isoDow("2026-07-13")).toBe(1); // Monday
    expect(weekStartStr("2026-07-12")).toBe("2026-07-06");
    expect(weekStartStr("2026-07-13")).toBe("2026-07-13");
  });

  it("computes quarters", () => {
    expect(quarterOf("2026-07-12")).toEqual({
      quarter: 3,
      start: "2026-07-01",
      end: "2026-09-30",
    });
    expect(quarterOf("2026-12-31")).toEqual({
      quarter: 4,
      start: "2026-10-01",
      end: "2026-12-31",
    });
  });

  it("builds inclusive ranges", () => {
    expect(dateRange("2026-02-27", "2026-03-02")).toEqual([
      "2026-02-27",
      "2026-02-28",
      "2026-03-01",
      "2026-03-02",
    ]);
  });
});
