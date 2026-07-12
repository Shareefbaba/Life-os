import { describe, expect, it } from "vitest";

import { parseQuickCapture } from "@/lib/quick-capture";

// 2026-07-12 is a Sunday.
const TODAY = "2026-07-12";

describe("parseQuickCapture", () => {
  it("parses the canonical example: 'gym tomorrow 7am #health'", () => {
    const r = parseQuickCapture("gym tomorrow 7am #health", TODAY);
    expect(r).toEqual({
      title: "gym",
      dueDate: "2026-07-13",
      dueTime: "07:00",
      tags: ["health"],
    });
  });

  it("returns plain text untouched as the title", () => {
    const r = parseQuickCapture("Refactor the ingest endpoint", TODAY);
    expect(r.title).toBe("Refactor the ingest endpoint");
    expect(r.dueDate).toBeUndefined();
    expect(r.tags).toEqual([]);
  });

  it("parses today/tonight", () => {
    expect(parseQuickCapture("meditate tonight", TODAY).dueDate).toBe(TODAY);
    expect(parseQuickCapture("pay rent today", TODAY).dueDate).toBe(TODAY);
  });

  it("parses weekday names as the next occurrence", () => {
    const r = parseQuickCapture("standup monday", TODAY);
    expect(r.dueDate).toBe("2026-07-13"); // tomorrow is Monday
    // a weekday that equals today rolls to next week
    expect(parseQuickCapture("review sunday", TODAY).dueDate).toBe("2026-07-19");
  });

  it("parses 'next <weekday>' as one week later", () => {
    expect(parseQuickCapture("plan next monday", TODAY).dueDate).toBe("2026-07-20");
  });

  it("parses explicit ISO dates", () => {
    expect(parseQuickCapture("file taxes 2026-07-31", TODAY).dueDate).toBe("2026-07-31");
  });

  it("parses 12h and 24h times; a bare time implies today", () => {
    expect(parseQuickCapture("call amma at 7:30pm", TODAY)).toMatchObject({
      title: "call amma",
      dueDate: TODAY,
      dueTime: "19:30",
    });
    expect(parseQuickCapture("deep work 09:00", TODAY).dueTime).toBe("09:00");
    expect(parseQuickCapture("dinner 8pm", TODAY).dueTime).toBe("20:00");
    expect(parseQuickCapture("lunch 12pm", TODAY).dueTime).toBe("12:00");
    expect(parseQuickCapture("walk 12am tomorrow", TODAY).dueTime).toBe("00:00");
  });

  it("parses multiple tags, priority, and estimates", () => {
    const r = parseQuickCapture(
      "write blog post tomorrow #writing #shareefbaba !high ~1h30m",
      TODAY
    );
    expect(r).toEqual({
      title: "write blog post",
      dueDate: "2026-07-13",
      tags: ["writing", "shareefbaba"],
      priority: "high",
      estMinutes: 90,
    });
    expect(parseQuickCapture("chores ~45m", TODAY).estMinutes).toBe(45);
    expect(parseQuickCapture("study ~2h", TODAY).estMinutes).toBe(120);
    expect(parseQuickCapture("quick fix !urgent", TODAY).priority).toBe("urgent");
  });

  it("does not treat mid-word matches as tokens", () => {
    const r = parseQuickCapture("email c-suite about montage", TODAY);
    expect(r.title).toBe("email c-suite about montage");
    expect(r.dueDate).toBeUndefined();
  });
});
