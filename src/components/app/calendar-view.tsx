"use client";

import * as React from "react";
import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, ExternalLink, RefreshCw } from "lucide-react";
import { signInWithGoogle } from "@/app/actions";
import { GOOGLE_CALENDAR } from "@/lib/features";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { parseQuickAdd } from "@/lib/parse";
import type { Cal, CalEvent } from "@/app/api/google/events/route";
import { EventDialog, send, type Draft } from "./event-dialog";
import { TaskRow } from "./task-row";
import { useHydrated } from "./atoms";
import { cn } from "@/lib/utils";

type Feed = { connected: boolean; events: CalEvent[]; reason?: string; calendars?: Cal[]; notices?: string[] };

const NOTICES: Record<string, string> = {
  calendar_list: "Only your main calendar is showing. Reconnect to include your other calendars.",
  tasks_scope: "Reconnect and allow Google Tasks to see and tick your tasks.",
  tasks_disabled: "Enable the Google Tasks API in Google Cloud to include Google Tasks.",
};
const cache = new Map<string, Feed>(); // revisiting a month paints instantly, then revalidates

/** dark text on light calendar colors, white on the rest */
function textOn(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return "var(--accent-fg)";
  const n = parseInt(color.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? "#111" : "#fff";
}

const REASONS: Record<string, string> = {
  api_disabled: "The Google Calendar API is off in your Google Cloud project. Enable it, then refresh.",
  scope: "Calendar permission wasn't granted. Connect again and tick the calendar checkbox.",
  expired: "Your Google connection expired. Connect again.",
  google: "Google didn't answer properly. Try refreshing.",
};

function useEvents(from: Date, to: Date) {
  const key = `${from.toISOString()}|${to.toISOString()}`;
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const [loading, setLoading] = React.useState(false);
  const load = React.useCallback(async () => {
    if (!GOOGLE_CALENDAR) return;
    const [f, t] = key.split("|");
    setLoading(true);
    try {
      const r = await fetch(`/api/google/events?from=${encodeURIComponent(f)}&to=${encodeURIComponent(t)}`);
      if (r.ok) cache.set(key, await r.json());
    } catch {}
    setLoading(false);
    bump();
  }, [key]);
  React.useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);
  /** apply locally first, then confirm with Google; roll back if it refuses */
  const mutate = React.useCallback(async (method: "POST" | "PATCH" | "DELETE", body: object, optimistic: (e: CalEvent[]) => CalEvent[]) => {
    const before = cache.get(key);
    if (before) cache.set(key, { ...before, events: optimistic(before.events) });
    bump();
    const ok = await send(method, body);
    if (!ok && before) cache.set(key, before);
    if (ok) for (const k of [...cache.keys()]) if (k !== key) cache.delete(k);
    await load();
  }, [key, load]);
  return { feed: cache.get(key), loading, reload: load, mutate };
}

export function CalendarView() {
  const hydrated = useHydrated();
  const tasks = useStore((s) => s.tasks);
  const [month, setMonth] = React.useState(() => startOfMonth(new Date()));
  const [day, setDay] = React.useState(() => startOfDay(new Date()));
  const [text, setText] = React.useState("");
  const from = startOfWeek(month, { weekStartsOn: 1 });
  const to = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const { feed, loading, reload, mutate } = useEvents(from, to);
  const calShown = useStore((s) => s.calShown);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  if (!hydrated) return null;

  const days = eachDayOfInterval({ start: from, end: to });
  const tasksOn = (d: Date) => tasks.filter((t) => t.dueAt && t.status !== "canceled" && isSameDay(new Date(t.dueAt), d));
  const notices = (feed?.notices ?? []).filter((n) => calShown[`notice:${n}`] !== false);
  const allCalendars = feed?.calendars ?? [];
  const allEvents = feed?.events ?? [];
  const isShown = (c: Cal) => calShown[c.id] ?? c.selected;
  const hidden = new Set(allCalendars.filter((c) => !isShown(c)).map((c) => c.id));
  const writable = (feed?.calendars ?? []).filter((c) => c.writable);
  /** always clickable: if Google can't take the event yet, say why and offer the fix */
  const newEvent = (d: Date) => {
    if (!GOOGLE_CALENDAR) return;
    if (feed?.connected && writable.length > 0) return setDraft({ day: d });
    if (!feed) {
      toast(loading ? "Still loading your calendar. Try again in a second." : "Couldn't reach your calendar. Press refresh.");
      return;
    }
    toast.error(feed.connected ? "None of your calendars can be edited yet." : (feed.reason && REASONS[feed.reason]) || "Connect Google Calendar first.", {
      action: { label: "Connect", onClick: () => { const f = new FormData(); f.set("next", "calendar"); signInWithGoogle(f); } },
      duration: 10000,
    });
  };
  const pickDay = (d: Date) => {
    setDay(d);
    requestAnimationFrame(() => document.getElementById("day-panel")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  };
  const tickTask = (e: CalEvent) =>
    mutate("PATCH", { kind: "task", calendarId: e.calendarId, eventId: e.eventId, done: !e.done }, (all) => all.map((x) => (x.id === e.id ? { ...x, done: !e.done } : x)));
  const eventsOn = (d: Date) => allEvents.filter((e) => {
    if (hidden.has(e.kind === "task" ? "tasks" : e.calendarId)) return false;
    const start = new Date(e.start);
    if (!e.allDay) return isSameDay(start, d);
    return d >= startOfDay(start) && d < new Date(e.end); // all-day end is exclusive
  });
  const go = (n: number) => { const m = addMonths(month, n); setMonth(m); setDay(m); };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const s = useStore.getState();
    const p = parseQuickAdd(text, s.projects);
    if (!p.title) return;
    const due = new Date(day);
    if (p.hasTime && p.dueAt) { const t = new Date(p.dueAt); due.setHours(t.getHours(), t.getMinutes()); }
    s.addTask({ title: p.title, dueAt: due.toISOString(), hasTime: p.hasTime, priority: p.priority ?? 0, projectId: p.projectId });
    setText("");
  };

  const iconBtn = "grid size-9 place-items-center rounded-xl border border-border hover:bg-hover";

  return (
    <div className="px-3 py-5 sm:px-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-[26px] font-bold tracking-tight">{format(month, "MMMM yyyy")}</h2>
        <button className={iconBtn} onClick={() => go(-1)} aria-label="Previous month"><ChevronLeft className="size-5" /></button>
        <button className="h-9 rounded-xl border border-border px-3 text-[14px] hover:bg-hover" onClick={() => { setMonth(startOfMonth(new Date())); setDay(startOfDay(new Date())); }}>Today</button>
        <button className={iconBtn} onClick={() => go(1)} aria-label="Next month"><ChevronRight className="size-5" /></button>
        {GOOGLE_CALENDAR && <>
        <button onClick={() => newEvent(day)} className="order-last flex h-9 items-center gap-1.5 rounded-xl bg-accent px-3 text-[14px] font-bold text-accent-fg active:scale-95"><CalendarPlus className="size-4" /> New event</button>
        <button className={iconBtn} onClick={reload} aria-label="Refresh Google Calendar"><RefreshCw className={cn("size-4", loading && "animate-spin")} /></button>
        </>}
      </div>

      {!GOOGLE_CALENDAR && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3">
          <p className="min-w-[200px] flex-1 text-[14px]">Your to-dos show here by date. Google Calendar sync is on the way.</p>
          <button disabled className="flex h-9 cursor-not-allowed items-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-[14px] font-bold text-muted"><CalendarPlus className="size-4" /> Connect Google Calendar · Coming soon</button>
        </div>
      )}

      {feed && !feed.connected && (
        <form action={signInWithGoogle} className="mb-3 flex flex-wrap items-center gap-3 rounded-2xl bg-accent-soft px-4 py-3">
          <input type="hidden" name="next" value="calendar" />
          <p className="min-w-[200px] flex-1 text-[14px]">{feed.reason ? REASONS[feed.reason] : "Connect Google Calendar to see your events here."}</p>
          <button className="flex h-9 items-center gap-2 rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg"><CalendarPlus className="size-4" /> Connect Google Calendar</button>
        </form>
      )}

      {feed?.connected && notices.length > 0 && (
        <form action={signInWithGoogle} className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3">
          <input type="hidden" name="next" value="calendar" />
          <div className="min-w-[200px] flex-1 text-[14px]">{notices.map((n) => <p key={n}>{NOTICES[n]}</p>)}</div>
          {notices.includes("tasks_disabled") && (
            <a href="https://console.cloud.google.com/apis/library/tasks.googleapis.com" target="_blank" rel="noopener noreferrer" className="flex h-9 items-center rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg">Enable Tasks API</a>
          )}
          {notices.some((n) => n !== "tasks_disabled") && <button className="h-9 rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg">Reconnect</button>}
          <button type="button" onClick={() => useStore.getState().set({ calShown: { ...calShown, ...Object.fromEntries(notices.map((n) => [`notice:${n}`, false])) } })} className="h-9 rounded-xl px-3 text-[14px] text-muted hover:bg-hover">Don&apos;t show again</button>
        </form>
      )}

      {allCalendars.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Calendars shown">
          {allCalendars.map((c) => (
            <button
              key={c.id} role="checkbox" aria-checked={isShown(c)}
              onClick={() => useStore.getState().set({ calShown: { ...calShown, [c.id]: !isShown(c) } })}
              className={cn("flex h-8 items-center gap-2 rounded-xl border border-border bg-surface px-2.5 text-[13px] hover:border-border-strong", !isShown(c) && "text-dim")}
            >
              <span className="grid size-4 place-items-center rounded-[5px] border-2 text-white" style={{ borderColor: c.color, background: isShown(c) ? c.color : "transparent" }}>
                {isShown(c) && <Check className="size-3" strokeWidth={4} />}
              </span>
              {c.name}
            </button>
          ))}
        </div>
      )}

      {draft && <EventDialog draft={draft} calendars={writable} onClose={() => setDraft(null)} mutate={mutate} />}

      <div className="overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="grid grid-cols-7 border-b border-border text-center text-[13px] text-muted">
          {Array.from({ length: 7 }, (_, i) => <div key={i} className="py-2">{format(addDays(from, i), "EEE")}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d, i) => {
            const items = [
              ...eventsOn(d).map((e) => ({ id: e.id, title: e.title, color: e.color, done: e.done, time: e.allDay ? null : format(new Date(e.start), "h:mm") })),
              ...tasksOn(d).map((t) => ({ id: t.id, title: t.title, color: "var(--accent)", done: t.status === "done", time: null })),
            ];
            const today = isSameDay(d, new Date());
            return (
              <button
                key={d.toISOString()} onClick={() => pickDay(d)} onDoubleClick={() => newEvent(d)} aria-pressed={isSameDay(d, day)} aria-label={`${format(d, "MMMM d")}, ${items.length} items`}
                className={cn("flex min-h-[56px] min-w-0 flex-col gap-1 border-border p-1 text-left hover:bg-hover sm:min-h-[78px] sm:p-1.5", i % 7 && "border-l", i >= 7 && "border-t", isSameDay(d, day) && "bg-accent-soft")}
              >
                <span className={cn("grid size-7 place-items-center rounded-full text-[14px]", !isSameMonth(d, month) && "text-dim", today && "bg-accent font-bold text-accent-fg")}>{format(d, "d")}</span>
                {items.slice(0, 2).map((it) => (
                  <span key={it.id} style={it.time ? undefined : { background: it.color, color: textOn(it.color) }} className={cn("hidden items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[12px] sm:flex", it.done && "line-through opacity-50")}>
                    {it.time && <><span className="size-2 shrink-0 rounded-full" style={{ background: it.color }} /><span className="shrink-0 text-muted">{it.time}</span></>}
                    <span className="truncate">{it.title}</span>
                  </span>
                ))}
                {items.length > 2 && <span className="hidden text-[12px] text-dim sm:block">+{items.length - 2} more</span>}
                {items.length > 0 && <span className="flex gap-0.5 sm:hidden">{items.slice(0, 4).map((it) => <span key={it.id} className="size-1.5 rounded-full" style={{ background: it.color }} />)}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <section id="day-panel" className="-mx-3 mt-5 scroll-mb-6 sm:-mx-5">
        <div className="mb-2 flex items-center justify-between gap-2 px-4 sm:px-6">
          <h3 className="text-[18px] font-bold">{format(day, "EEEE, MMMM d")}</h3>
          {GOOGLE_CALENDAR && <button onClick={() => newEvent(day)} className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border-strong px-3 text-[14px] hover:bg-hover"><CalendarPlus className="size-4" /> Add event</button>}
        </div>
        {eventsOn(day).map((e) => (
          <div key={e.id} className="mx-3 mb-2 flex items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3 hover:border-border-strong sm:mx-5">
            {e.kind === "task" ? (
              <button role="checkbox" aria-checked={e.done} aria-label={`Done: ${e.title}`} onClick={() => tickTask(e)}
                className={cn("grid size-6 shrink-0 place-items-center rounded-lg border-2 active:scale-75", e.done ? "text-white" : "text-transparent hover:text-dim")}
                style={{ borderColor: e.color, background: e.done ? e.color : "transparent" }}>
                <Check className="size-4" strokeWidth={3.5} />
              </button>
            ) : (
              <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: e.color }} />
            )}
            <button disabled={!e.editable} onClick={() => setDraft({ day, event: e })} className="min-w-0 flex-1 text-left disabled:cursor-default">
              <span className={cn("block truncate text-[16px]", e.done && "text-dim line-through")}>{e.title}</span>
              <span className="block truncate text-[13px] text-muted">{e.allDay ? "All day" : `${format(new Date(e.start), "h:mm a")} – ${format(new Date(e.end), "h:mm a")}`} · {e.calendar}{e.editable ? "" : " · view only"}</span>
            </button>
            <a href={e.link} target="_blank" rel="noopener noreferrer" aria-label="Open in Google" className="grid size-8 place-items-center rounded-lg text-dim hover:bg-hover hover:text-text"><ExternalLink className="size-4" /></a>
          </div>
        ))}
        {tasksOn(day).map((t) => <TaskRow key={t.id} task={t} />)}
        <form onSubmit={add} className="mx-3 flex items-center gap-2 rounded-2xl border-2 border-dashed border-border-strong px-3.5 py-2.5 focus-within:border-solid focus-within:border-accent sm:mx-5">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Add a to-do on ${format(day, "MMM d")}…`} aria-label="Add a to-do on this day" className="h-8 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-dim" />
          {text.trim() && <button className="h-8 rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg">Add</button>}
        </form>
      </section>
    </div>
  );
}
