import { addDays, format, startOfDay, subDays } from "date-fns";
import type { Cal, CalEvent } from "@/app/api/google/events/route";
import { GOOGLE_CALENDAR } from "@/lib/features";

export type CalendarContext =
  | { status: "ok"; range: string; events: { title: string; when: string; calendar: string; done?: boolean }[] }
  | { status: "not_connected" | "error" | "coming_soon" };

const ABOUT_TIME =
  /\b(calend[ae]r|cald?[ne]{1,2}d?[ae]?r|schedule|events?|meetings?|class(es)?|appointments?|agenda|free|busy|today|tonight|tomorrow|week(end)?|month|(mon|tues|wednes|thurs|fri|satur|sun)day|focus|plan|due|deadlines?|when)\b/i;

/** Calendar data only leaves the device when the conversation is actually about time. */
export const needsCalendar = (texts: string[]) => texts.some((t) => ABOUT_TIME.test(t));

const day = (d: Date) => format(d, "EEE yyyy-MM-dd");

function when(e: CalEvent) {
  const start = new Date(e.start);
  const end = new Date(e.end);
  if (e.allDay) {
    const last = subDays(end, 1); // Google's all-day end date is exclusive
    return last > start ? `${day(start)} to ${day(last)}, all day` : `${day(start)}, all day`;
  }
  return `${day(start)} ${format(start, "HH:mm")} to ${day(start) === day(end) ? "" : `${day(end)} `}${format(end, "HH:mm")}`;
}

/** The last week and the next six, limited to the calendars the user has switched on. */
export async function calendarContext(shown: Record<string, boolean>): Promise<CalendarContext> {
  if (!GOOGLE_CALENDAR) return { status: "coming_soon" };
  const from = subDays(startOfDay(new Date()), 7);
  const to = addDays(startOfDay(new Date()), 45);
  try {
    const res = await fetch(`/api/google/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return { status: "error" };
    const feed: { connected: boolean; events: CalEvent[]; calendars?: Cal[] } = await res.json();
    if (!feed.connected) return { status: "not_connected" };
    const hidden = new Set((feed.calendars ?? []).filter((c) => !(shown[c.id] ?? c.selected)).map((c) => c.id));
    return {
      status: "ok",
      range: `${day(from)} to ${day(to)}`,
      events: feed.events
        .filter((e) => !hidden.has(e.kind === "task" ? "tasks" : e.calendarId))
        .slice(0, 200)
        .map((e) => ({ title: e.title.slice(0, 200), when: when(e), calendar: e.calendar, ...(e.done ? { done: true } : {}) })),
    };
  } catch {
    return { status: "error" };
  }
}
