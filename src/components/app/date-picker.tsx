"use client";

import * as React from "react";
import { Popover } from "radix-ui";
import { Command } from "cmdk";
import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek, startOfDay } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, X, Clock } from "lucide-react";
import { presets, parseLoose } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Props = {
  value: string | null;
  hasTime?: boolean;
  onChange: (iso: string | null, hasTime: boolean) => void;
  children: React.ReactElement;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
  align?: "start" | "center" | "end";
};

/**
 * Linear-style: presets first, typing parses ("3d", "dec 20", "next fri"), calendar is last.
 */
export function DatePicker({ value, hasTime = false, onChange, children, open, onOpenChange, align = "start" }: Props) {
  const [o, setO] = React.useState(false);
  const isOpen = open ?? o;
  const setOpen = (v: boolean) => {
    (onOpenChange ?? setO)(v);
    if (!v) setTimeout(() => { setMode("list"); setQ(""); }, 120);
  };
  const [q, setQ] = React.useState("");
  const [mode, setMode] = React.useState<"list" | "calendar">("list");
  const [month, setMonth] = React.useState(() => (value ? new Date(value) : new Date()));
  const [time, setTime] = React.useState(hasTime && value ? format(new Date(value), "HH:mm") : "");

  const now = new Date();
  const all = presets(now);
  const parsed = q ? parseLoose(q, now) : null;
  const ql = q.trim().toLowerCase();
  const shown = ql ? all.filter((p) => p.keywords.includes(ql) || p.label.toLowerCase().includes(ql)) : all;

  const commit = (d: Date | null, t: boolean) => {
    onChange(d ? d.toISOString() : null, t);
    setOpen(false);
  };
  const withTime = (d: Date) => {
    if (!time) return { d: startOfDay(d), t: false };
    const [h, m] = time.split(":").map(Number);
    const x = startOfDay(d);
    x.setHours(h, m);
    return { d: x, t: true };
  };

  return (
    <Popover.Root open={isOpen} onOpenChange={setOpen}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          collisionPadding={8}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onClick={(e) => e.stopPropagation()}
          className="z-[90] w-[272px] overflow-hidden rounded-lg border border-border-strong bg-surface shadow-pop data-[state=open]:animate-[tip-in_90ms_ease-out]"
        >
          {mode === "list" ? (
            <Command loop shouldFilter={false}>
              <Command.Input
                autoFocus
                value={q}
                onValueChange={setQ}
                placeholder="Try: tomorrow, 3d, dec 20, next fri…"
                className="h-9 w-full border-b border-border bg-transparent px-3 text-[15px] outline-none placeholder:text-dim"
              />
              <Command.List className="max-h-[320px] overflow-auto p-1">
                {parsed && (
                  <Command.Item
                    value={`parsed-${parsed.date.toISOString()}`}
                    onSelect={() => commit(parsed.date, parsed.hasTime)}
                    className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[15px] data-[selected=true]:bg-hover"
                  >
                    <CalendarDays className="size-3.5 text-accent" />
                    <span className="flex-1 truncate">{format(parsed.date, parsed.hasTime ? "EEE, MMM d · h:mm a" : "EEEE, MMM d")}</span>
                    <span className="font-mono text-[13px] text-accent">↵</span>
                  </Command.Item>
                )}
                {shown.map((p) => (
                  <Command.Item
                    key={p.id}
                    value={p.id}
                    onSelect={() => commit(p.date, !!p.hasTime)}
                    className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[15px] data-[selected=true]:bg-hover"
                  >
                    <span className="flex-1 truncate">{p.label}</span>
                    <span className="font-mono text-[13px] text-dim">{format(p.date, p.hasTime ? "h:mm a" : "EEE, MMM d")}</span>
                  </Command.Item>
                ))}
                {!ql && value && (
                  <Command.Item
                    value="none"
                    onSelect={() => commit(null, false)}
                    className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[15px] text-muted data-[selected=true]:bg-hover"
                  >
                    <X className="size-3.5" /> No date
                  </Command.Item>
                )}
                {(!ql || "pick a date calendar".includes(ql)) && (
                  <Command.Item
                    value="calendar"
                    onSelect={() => setMode("calendar")}
                    className="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-[15px] data-[selected=true]:bg-hover"
                  >
                    <CalendarDays className="size-3.5 text-muted" />
                    <span className="flex-1">Pick a date…</span>
                    <ChevronRight className="size-3.5 text-dim" />
                  </Command.Item>
                )}
                {ql && !parsed && shown.length === 0 && <div className="px-3 py-2 text-[14px] text-dim">Can&apos;t read “{q}”. Try “fri” or “in 2w”.</div>}
              </Command.List>
            </Command>
          ) : (
            <div className="p-2">
              <div className="mb-1 flex items-center justify-between px-1">
                <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-hover" onClick={() => setMode("list")} aria-label="Back">
                  <ChevronLeft className="size-4" />
                </button>
                <div className="flex items-center gap-1">
                  <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-hover" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><ChevronLeft className="size-4" /></button>
                  <span className="w-24 text-center text-[15px] font-medium">{format(month, "MMM yyyy")}</span>
                  <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-hover" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><ChevronRight className="size-4" /></button>
                </div>
                <span className="size-7" />
              </div>
              <div className="grid grid-cols-7 text-center font-mono text-[12px] uppercase text-dim">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <div key={i} className="py-1">{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {eachDayOfInterval({ start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) }).map((d) => {
                  const sel = value && isSameDay(d, new Date(value));
                  return (
                    <button
                      key={d.toISOString()}
                      onClick={() => { const r = withTime(d); commit(r.d, r.t); }}
                      className={cn(
                        "grid h-8 place-items-center rounded-md text-[14px] hover:bg-hover",
                        !isSameMonth(d, month) && "text-dim",
                        isSameDay(d, new Date()) && "font-semibold text-accent",
                        sel && "bg-accent text-accent-fg hover:bg-accent",
                      )}
                    >
                      {format(d, "d")}
                    </button>
                  );
                })}
              </div>
              <label className="mt-2 flex items-center gap-2 border-t border-border px-1 pt-2 text-[14px] text-muted">
                <Clock className="size-3.5" /> Time (optional)
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="ml-auto rounded-md border border-border bg-transparent px-1.5 py-0.5 font-mono text-[14px] text-text outline-none focus:border-accent" />
              </label>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export { addDays };
