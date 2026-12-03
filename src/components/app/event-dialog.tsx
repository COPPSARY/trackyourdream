"use client";

import * as React from "react";
import { Dialog } from "radix-ui";
import { addDays, addHours, format } from "date-fns";
import { Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { signInWithGoogle } from "@/app/actions";
import type { Cal, CalEvent } from "@/app/api/google/events/route";

export type Draft = { day: Date; event?: CalEvent };
type Mutate = (method: "POST" | "PATCH" | "DELETE", body: object, optimistic: (e: CalEvent[]) => CalEvent[]) => Promise<void>;

const ERRORS: Record<string, string> = {
  scope: "Google hasn't granted edit permission yet.",
  expired: "Your Google connection expired.",
  forbidden: "You can't edit that calendar.",
};

export async function send(method: "POST" | "PATCH" | "DELETE", body: object) {
  try {
    const res = await fetch("/api/google/events", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return true;
    const reason: string = (await res.json().catch(() => ({}))).reason ?? "";
    toast.error(
      ERRORS[reason] ?? "Google didn't save that change.",
      reason === "scope" || reason === "expired"
        ? { action: { label: "Reconnect", onClick: () => { const f = new FormData(); f.set("next", "calendar"); signInWithGoogle(f); } }, duration: 10000 }
        : undefined,
    );
  } catch {
    toast.error("You seem to be offline. Nothing was changed.");
  }
  return false;
}

function openPicker(e: React.MouseEvent<HTMLInputElement>) {
  try {
    e.currentTarget.showPicker();
  } catch {}
}

const input = "h-10 w-full rounded-xl border border-border bg-bg px-3 text-[15px] outline-none focus:border-accent";

export function EventDialog({ draft, calendars, onClose, mutate }: { draft: Draft; calendars: Cal[]; onClose: () => void; mutate: Mutate }) {
  const e = draft.event;
  const isTask = e?.kind === "task";
  const base = e ? new Date(e.start) : new Date(new Date(draft.day).setHours(9, 0, 0, 0));
  const baseEnd = e ? new Date(e.end) : addHours(base, 1);
  const [title, setTitle] = React.useState(e?.title ?? "");
  const [allDay, setAllDay] = React.useState(e?.allDay ?? false);
  const [date, setDate] = React.useState(format(base, "yyyy-MM-dd"));
  // all-day end dates from Google are exclusive; show the last real day
  const [endDate, setEndDate] = React.useState(format(e?.allDay ? addDays(baseEnd, -1) : baseEnd, "yyyy-MM-dd"));
  const [from, setFrom] = React.useState(format(base, "HH:mm"));
  const [to, setTo] = React.useState(format(baseEnd, "HH:mm"));
  const [calendarId, setCalendarId] = React.useState(e?.calendarId ?? calendars[0]?.id ?? "primary");
  const [confirming, setConfirming] = React.useState(false);

  const wholeDay = allDay || isTask;
  const lastDay = isTask || endDate < date ? date : endDate;
  const start = new Date(`${date}T${wholeDay ? "00:00" : from}`);
  const end = wholeDay ? addDays(new Date(`${lastDay}T00:00`), 1) : new Date(`${lastDay}T${to}`);
  const valid = !!title.trim() && !isNaN(+start) && !isNaN(+end) && end > start;

  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!valid) return;
    const when = wholeDay
      ? { allDay: true, start: format(start, "yyyy-MM-dd"), end: format(end, "yyyy-MM-dd") }
      : { allDay: false, start: start.toISOString(), end: end.toISOString() };
    const local = { title: title.trim(), allDay: wholeDay, start: wholeDay ? `${when.start}T00:00:00` : when.start, end: wholeDay ? `${when.end}T00:00:00` : when.end };
    onClose();
    if (e) {
      mutate("PATCH", { kind: e.kind, calendarId: e.calendarId, eventId: e.eventId, title: local.title, when }, (all) => all.map((x) => (x.id === e.id ? { ...x, ...local } : x)));
    } else {
      const cal = calendars.find((c) => c.id === calendarId);
      mutate("POST", { calendarId, title: local.title, when }, (all) => [
        ...all,
        { ...local, id: `tmp-${all.length}-${local.start}`, link: "https://calendar.google.com", calendar: cal?.name ?? "", color: cal?.color ?? "#4285f4", kind: "event", calendarId, eventId: "", editable: false, recurring: false, done: false },
      ]);
    }
  };

  const remove = () => {
    if (!e) return;
    if (!confirming) return setConfirming(true);
    onClose();
    mutate("DELETE", { kind: e.kind, calendarId: e.calendarId, eventId: e.eventId }, (all) => all.filter((x) => x.id !== e.id));
  };

  return (
    <Dialog.Root open onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/40" />
        <Dialog.Content className="fixed left-1/2 top-[12vh] z-[81] w-[min(460px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-border-strong bg-surface p-5 shadow-pop">
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-[18px] font-bold">{e ? (isTask ? "Edit Google task" : "Edit event") : "New event"}</Dialog.Title>
            <Dialog.Close aria-label="Close" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover"><X className="size-4" /></Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Saved to your Google account.</Dialog.Description>
          <form onSubmit={save} className="space-y-3">
            <input autoFocus value={title} onChange={(x) => setTitle(x.target.value)} placeholder="Title" aria-label="Title" className={input} />
            {!isTask && (
              <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={allDay} onChange={(x) => setAllDay(x.target.checked)} className="size-4 accent-[var(--accent)]" /> All day</label>
            )}
            <div className="grid grid-cols-2 gap-2">
              <input type="date" onClick={openPicker} aria-label={isTask ? "Due date" : "Start date"} value={date} onChange={(x) => { setDate(x.target.value); if (endDate < x.target.value) setEndDate(x.target.value); }} className={input} />
              {!wholeDay && <input type="time" onClick={openPicker} aria-label="Start time" value={from} onChange={(x) => setFrom(x.target.value)} className={input} />}
              {!isTask && <input type="date" onClick={openPicker} aria-label="End date" value={endDate} min={date} onChange={(x) => setEndDate(x.target.value)} className={input} />}
              {!wholeDay && <input type="time" onClick={openPicker} aria-label="End time" value={to} onChange={(x) => setTo(x.target.value)} className={input} />}
            </div>
            {!e && (
              <select aria-label="Calendar" value={calendarId} onChange={(x) => setCalendarId(x.target.value)} className={input}>
                {calendars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            {e?.recurring && <p className="text-[13px] text-muted">This repeats. Changes apply to this occurrence only.</p>}
            {!valid && !!title.trim() && <p className="text-[13px] text-danger">The end has to be after the start.</p>}
            <div className="flex items-center gap-2 pt-1">
              {e && <button type="button" onClick={remove} className="flex h-10 items-center gap-1.5 rounded-xl px-3 text-[14px] text-danger hover:bg-danger/10"><Trash2 className="size-4" />{confirming ? "Click again to delete" : "Delete"}</button>}
              <button disabled={!valid} className="ml-auto h-10 rounded-xl bg-accent px-5 text-[14px] font-bold text-accent-fg disabled:opacity-40">{e ? "Save" : "Add event"}</button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
