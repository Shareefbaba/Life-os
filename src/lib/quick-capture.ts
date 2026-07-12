import { addDaysStr, isoDow } from "@/lib/dates";

/**
 * Natural-language quick capture:
 *   "gym tomorrow 7am #health !high ~45m"
 * → { title: "gym", dueDate: <tomorrow>, dueTime: "07:00",
 *     tags: ["health"], priority: "high", estMinutes: 45 }
 *
 * Supported tokens (all optional, any order, removed from the title):
 *   dates:    today | tomorrow | tod | tmr | <weekday> | next <weekday> | YYYY-MM-DD
 *   times:    7am | 7.30pm | 7:30pm | 19:00
 *   tags:     #tag (repeatable)
 *   priority: !low | !med | !medium | !high | !urgent
 *   estimate: ~30m | ~2h | ~1h30m
 */

export type QuickCapture = {
  title: string;
  dueDate?: string;
  dueTime?: string;
  tags: string[];
  priority?: "low" | "medium" | "high" | "urgent";
  estMinutes?: number;
};

const WEEKDAYS = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
];

const PRIORITY_MAP: Record<string, QuickCapture["priority"]> = {
  low: "low",
  med: "medium",
  medium: "medium",
  high: "high",
  urgent: "urgent",
};

/** The next occurrence of `weekday` strictly after today. */
function nextWeekday(today: string, weekday: number): string {
  let delta = weekday - isoDow(today);
  if (delta <= 0) delta += 7;
  return addDaysStr(today, delta);
}

export function parseQuickCapture(input: string, today: string): QuickCapture {
  let text = ` ${input.trim()} `;
  const result: QuickCapture = { title: "", tags: [] };

  // tags
  text = text.replace(/\s#([\w-]+)/g, (_, tag: string) => {
    result.tags.push(tag.toLowerCase());
    return " ";
  });

  // priority
  text = text.replace(/\s!(low|med|medium|high|urgent)\b/gi, (_, p: string) => {
    result.priority = PRIORITY_MAP[p.toLowerCase()];
    return " ";
  });

  // estimate: ~45m, ~2h, ~1h30m
  text = text.replace(
    /\s~(?:(\d+)h)?(?:(\d+)m?)?\b/gi,
    (match, h: string | undefined, m: string | undefined) => {
      const minutes = (h ? Number(h) * 60 : 0) + (m ? Number(m) : 0);
      if (minutes <= 0) return match;
      result.estMinutes = minutes;
      return " ";
    }
  );

  // explicit ISO date
  text = text.replace(/\s(\d{4}-\d{2}-\d{2})\b/, (_, iso: string) => {
    result.dueDate = iso;
    return " ";
  });

  // relative dates
  if (!result.dueDate) {
    text = text.replace(/\s(today|tod|tonight)\b/i, () => {
      result.dueDate = today;
      return " ";
    });
  }
  if (!result.dueDate) {
    text = text.replace(/\s(tomorrow|tmr|tmrw)\b/i, () => {
      result.dueDate = addDaysStr(today, 1);
      return " ";
    });
  }
  if (!result.dueDate) {
    const wd = new RegExp(`\\s(next\\s+)?(${WEEKDAYS.join("|")})\\b`, "i");
    text = text.replace(wd, (_, next: string | undefined, day: string) => {
      const target = WEEKDAYS.indexOf(day.toLowerCase()) + 1;
      let date = nextWeekday(today, target);
      if (next) date = addDaysStr(date, 7);
      result.dueDate = date;
      return " ";
    });
  }

  // time: 7am / 7.30pm / 7:30pm / 19:00
  text = text.replace(
    /\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i,
    (_, hh: string, mm: string | undefined, ap: string) => {
      let h = Number(hh) % 12;
      if (ap.toLowerCase() === "pm") h += 12;
      result.dueTime = `${String(h).padStart(2, "0")}:${mm ?? "00"}`;
      if (!result.dueDate) result.dueDate = today;
      return " ";
    }
  );
  if (!result.dueTime) {
    text = text.replace(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/, (_, hh: string, mm: string) => {
      result.dueTime = `${hh.padStart(2, "0")}:${mm}`;
      if (!result.dueDate) result.dueDate = today;
      return " ";
    });
  }

  result.title = text.replace(/\s+/g, " ").trim();
  return result;
}
