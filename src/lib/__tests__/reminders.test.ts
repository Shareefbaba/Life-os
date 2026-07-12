import { describe, expect, it } from "vitest";

import {
  computeNextRunAt,
  deferForQuietHours,
  isValidCron,
  quietHoursFromPrefs,
} from "@/lib/reminders";

describe("computeNextRunAt", () => {
  it("computes the next daily fire in IST", () => {
    // 21:30 IST daily; from 15:30 IST → today 21:30 IST = 16:00 UTC
    const from = new Date("2026-07-12T10:00:00Z");
    expect(computeNextRunAt("30 21 * * *", "Asia/Kolkata", from).toISOString()).toBe(
      "2026-07-12T16:00:00.000Z"
    );
  });

  it("rolls to the next day once today's slot has passed", () => {
    // from 22:00 IST (16:30 UTC) → tomorrow 21:30 IST
    const from = new Date("2026-07-12T16:30:00Z");
    expect(computeNextRunAt("30 21 * * *", "Asia/Kolkata", from).toISOString()).toBe(
      "2026-07-13T16:00:00.000Z"
    );
  });

  it("handles weekly crons (Sunday 18:00 IST)", () => {
    // 2026-07-12 is a Sunday; from Monday 13th → next Sunday the 19th
    const from = new Date("2026-07-13T00:00:00Z");
    expect(computeNextRunAt("0 18 * * 0", "Asia/Kolkata", from).toISOString()).toBe(
      "2026-07-19T12:30:00.000Z"
    );
  });

  it("is timezone-generic across a DST transition", () => {
    // US DST starts 2026-03-08. 9am America/New_York:
    // Mar 7 (EST, UTC-5) 9:00 = 14:00Z; Mar 8 (EDT, UTC-4) 9:00 = 13:00Z.
    const beforeShift = new Date("2026-03-07T00:00:00Z");
    expect(
      computeNextRunAt("0 9 * * *", "America/New_York", beforeShift).toISOString()
    ).toBe("2026-03-07T14:00:00.000Z");

    const afterSaturdaySlot = new Date("2026-03-07T15:00:00Z");
    expect(
      computeNextRunAt("0 9 * * *", "America/New_York", afterSaturdaySlot).toISOString()
    ).toBe("2026-03-08T13:00:00.000Z");
  });

  it("supports multi-slot crons", () => {
    // 10:00, 13:00, 16:00, 19:00 IST; from 14:00 IST → 16:00 IST = 10:30Z
    const from = new Date("2026-07-12T08:30:00Z");
    expect(
      computeNextRunAt("0 10,13,16,19 * * *", "Asia/Kolkata", from).toISOString()
    ).toBe("2026-07-12T10:30:00.000Z");
  });
});

describe("isValidCron", () => {
  it("accepts valid and rejects invalid expressions", () => {
    expect(isValidCron("*/15 * * * *")).toBe(true);
    expect(isValidCron("0 18 * * 0")).toBe(true);
    expect(isValidCron("99 99 * * *")).toBe(false);
    expect(isValidCron("not a cron")).toBe(false);
  });
});

describe("deferForQuietHours", () => {
  const quiet = { start: "22:30", end: "07:30" };

  it("passes through when outside the window", () => {
    const at = new Date("2026-07-12T06:30:00Z"); // 12:00 IST
    expect(deferForQuietHours(at, "Asia/Kolkata", quiet)).toEqual(at);
  });

  it("defers a late-night send to the end of the window next morning", () => {
    const at = new Date("2026-07-12T17:30:00Z"); // 23:00 IST
    // → 07:30 IST on the 13th = 02:00Z
    expect(deferForQuietHours(at, "Asia/Kolkata", quiet).toISOString()).toBe(
      "2026-07-13T02:00:00.000Z"
    );
  });

  it("defers an early-morning send to the same morning", () => {
    const at = new Date("2026-07-12T00:00:00Z"); // 05:30 IST
    // → 07:30 IST same day = 02:00Z
    expect(deferForQuietHours(at, "Asia/Kolkata", quiet).toISOString()).toBe(
      "2026-07-12T02:00:00.000Z"
    );
  });

  it("handles non-wrapping windows and missing config", () => {
    const lunch = { start: "13:00", end: "14:00" };
    const at = new Date("2026-07-12T08:00:00Z"); // 13:30 IST
    expect(deferForQuietHours(at, "Asia/Kolkata", lunch).toISOString()).toBe(
      "2026-07-12T08:30:00.000Z" // 14:00 IST
    );
    expect(deferForQuietHours(at, "Asia/Kolkata", null)).toEqual(at);
  });
});

describe("quietHoursFromPrefs", () => {
  it("parses valid prefs and rejects malformed ones", () => {
    expect(
      quietHoursFromPrefs({ quiet_hours: { start: "22:30", end: "07:30" } })
    ).toEqual({ start: "22:30", end: "07:30" });
    expect(quietHoursFromPrefs({})).toBeNull();
    expect(quietHoursFromPrefs(null)).toBeNull();
    expect(quietHoursFromPrefs({ quiet_hours: { start: "22:30" } })).toBeNull();
    expect(quietHoursFromPrefs({ quiet_hours: { start: "late", end: "early" } })).toBeNull();
  });
});
