import {
  addDays, addMonths, endOfMonth, endOfQuarter, format, isSameDay, isToday, isTomorrow, isYesterday,
  nextMonday, nextSaturday, startOfDay, startOfMonth, differenceInCalendarDays, isThisYear, setHours, setMinutes,
  isSaturday, isSunday, isFriday, getDay,
} from "date-fns";
import * as chrono from "chrono-node";

export type DatePreset = { id: string; label: string; date: Date; hasTime?: boolean; keywords: string };

export function presets(now = new Date()): DatePreset[] {
  const today = startOfDay(now);
  const out: DatePreset[] = [];
  if (now.getHours() < 17) {
    out.push({ id: "later", label: "Later today", date: setMinutes(setHours(today, 18), 0), hasTime: true, keywords: "later today tonight evening" });
  }
  out.push({ id: "tomorrow", label: "Tomorrow", date: addDays(today, 1), keywords: "tomorrow tmrw" });
  if (!isSaturday(now) && !isSunday(now)) out.push({ id: "weekend", label: "This weekend", date: nextSaturday(today), keywords: "weekend sat saturday" });
  const nm = nextMonday(today);
  out.push({ id: "nextweek", label: "Next week", date: nm, keywords: "next week monday" });
  // end of this week = Friday (hidden if today is Fri/Sat/Sun)
  const dow = getDay(now);
  if (dow >= 1 && dow <= 4) out.push({ id: "eow", label: "End of this week", date: addDays(today, 5 - dow), keywords: "end of week friday eow" });
  const eom = startOfDay(endOfMonth(today));
  if (!isSameDay(eom, today)) out.push({ id: "eom", label: "End of this month", date: eom, keywords: "end of month eom" });
  const eoq = startOfDay(endOfQuarter(today));
  if (!isSameDay(eoq, eom) && !isSameDay(eoq, today)) out.push({ id: "eoq", label: "End of this quarter", date: eoq, keywords: "end of quarter eoq q" });
  out.push({ id: "nextmonth", label: "Next month", date: startOfMonth(addMonths(today, 1)), keywords: "next month" });
  return out;
}

/** "3d", "2w", "in 5 days", "dec 20", "next fri" → Date | null */
export function parseLoose(q: string, now = new Date()): { date: Date; hasTime: boolean } | null {
  const s = q.trim().toLowerCase();
  if (!s) return null;
  const rel = s.match(/^(?:in\s+)?(\d{1,3})\s*(d|day|days|w|wk|wks|week|weeks|m|mo|month|months)$/);
  if (rel) {
    const n = parseInt(rel[1], 10);
    const u = rel[2][0];
    const base = startOfDay(now);
    const d = u === "d" ? addDays(base, n) : u === "w" ? addDays(base, n * 7) : addMonths(base, n);
    return { date: d, hasTime: false };
  }
  const r = chrono.parse(q, now, { forwardDate: true })[0];
  if (!r) return null;
  const hasTime = r.start.isCertain("hour");
  return { date: r.start.date(), hasTime };
}

/**
 * Dates from the model are the user's wall-clock time, even when it tacks on "Z" or an offset.
 * Reading them as UTC would shift "5pm" by the timezone difference.
 */
export function modelDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  let v = s.trim().replace(/(Z|[+-]\d{2}:?\d{2})$/i, "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) v += "T00:00:00"; // date-only would otherwise parse as UTC
  const d = new Date(v);
  return isNaN(+d) ? null : d;
}

export type DueTone = "overdue" | "today" | "soon" | "later";

export function dueInfo(dueAt: string | null, hasTime: boolean, now = new Date()) {
  if (!dueAt) return null;
  const d = new Date(dueAt);
  const diff = differenceInCalendarDays(startOfDay(d), startOfDay(now));
  let label: string;
  if (isToday(d)) label = "Today";
  else if (isTomorrow(d)) label = "Tomorrow";
  else if (isYesterday(d)) label = "Yesterday";
  else if (diff > 1 && diff < 7) label = format(d, "EEE");
  else label = format(d, isThisYear(d) ? "MMM d" : "MMM d, yyyy");
  if (hasTime) label += `, ${format(d, "h:mm a")}`;
  const overdue = hasTime ? d < now : diff < 0;
  const tone: DueTone = overdue ? "overdue" : diff === 0 ? "today" : diff <= 7 ? "soon" : "later";
  const full = format(d, hasTime ? "EEEE, MMM d yyyy · h:mm a" : "EEEE, MMM d yyyy");
  const rel =
    diff === 0 ? "today" : diff === 1 ? "tomorrow" : diff === -1 ? "yesterday" : diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
  return { label, tone, full, rel, diff };
}

export function dayBucket(dueAt: string | null, now = new Date()): string {
  if (!dueAt) return "No date";
  const diff = differenceInCalendarDays(startOfDay(new Date(dueAt)), startOfDay(now));
  if (diff < 0) return "Overdue";
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff < 7) return format(new Date(dueAt), "EEEE");
  if (diff < 14) return "Next week";
  return format(new Date(dueAt), "MMMM");
}

export { isFriday };
