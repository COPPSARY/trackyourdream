"use client";

import * as React from "react";
import { CalendarDays, Check, X } from "lucide-react";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { dueInfo } from "@/lib/dates";
import type { Priority, Status, Task } from "@/lib/types";
import { PRIORITY_LABEL, STATUS_LABEL } from "@/lib/types";

const noop = () => () => {};
export function useHydrated() {
  return React.useSyncExternalStore(noop, () => true, () => false);
}

export function StatusIcon({ status, className }: { status: Status; className?: string }) {
  const c = cn("size-[14px] shrink-0", className);
  switch (status) {
    case "todo":
      return (
        <svg viewBox="0 0 14 14" className={c}><circle cx="7" cy="7" r="5.5" fill="none" stroke="var(--muted)" strokeWidth="1.5" /></svg>
      );
    case "in_progress":
      return (
        <svg viewBox="0 0 14 14" className={c}>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="var(--warn)" strokeWidth="1.5" />
          <path d="M7 3.5a3.5 3.5 0 0 1 0 7z" fill="var(--warn)" />
        </svg>
      );
    case "done":
      return (
        <svg viewBox="0 0 14 14" className={c}>
          <circle cx="7" cy="7" r="6.25" fill="var(--accent)" />
          <path d="M4.3 7.2l1.9 1.9 3.5-3.7" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "canceled":
      return (
        <svg viewBox="0 0 14 14" className={c}>
          <circle cx="7" cy="7" r="6.25" fill="var(--dim)" />
          <path d="M5 5l4 4M9 5l-4 4" stroke="var(--bg)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function PriorityIcon({ priority, className }: { priority: Priority; className?: string }) {
  const c = cn("size-[14px] shrink-0", className);
  if (priority === 1)
    return (
      <svg viewBox="0 0 14 14" className={c}>
        <rect x="1" y="1" width="12" height="12" rx="3" fill="var(--danger)" />
        <path d="M7 4v4M7 9.6v.4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  const level = priority === 0 ? 0 : 5 - priority; // 2→3 bars, 3→2, 4→1
  return (
    <svg viewBox="0 0 14 14" className={c}>
      {priority === 0 ? (
        <path d="M2 7h2M6 7h2M10 7h2" stroke="var(--dim)" strokeWidth="1.5" strokeLinecap="round" />
      ) : (
        [0, 1, 2].map((i) => (
          <rect key={i} x={2 + i * 4} y={9 - i * 3} width="2.2" height={3 + i * 3} rx="0.8" fill={i < level ? "var(--muted)" : "var(--dim)"} opacity={i < level ? 1 : 0.4} />
        ))
      )}
    </svg>
  );
}

export function DueChip({ task, onClick, empty = false, className }: { task: Pick<Task, "dueAt" | "hasTime">; onClick?: () => void; empty?: boolean; className?: string }) {
  const info = dueInfo(task.dueAt, task.hasTime);
  if (!info && !empty) return null;
  const tone = info
    ? { overdue: "text-danger", today: "text-warn", soon: "text-text", later: "text-muted" }[info.tone]
    : "text-dim";
  const el = (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex h-[22px] shrink-0 items-center gap-1 rounded-md border border-border px-1.5 font-mono text-[13px] leading-none transition-colors hover:bg-hover",
        tone,
        className,
      )}
    >
      <CalendarDays className="size-3" strokeWidth={1.75} />
      {info ? info.label : "Date"}
    </button>
  );
  return (
    <Tip
      label={info ? info.full : "Set due date"}
      hint={info ? (info.tone === "overdue" ? `Overdue · ${info.rel}` : info.rel) : undefined}
      shortcut={info ? undefined : ["D"]}
      tipKey="due-chip"
    >
      {el}
    </Tip>
  );
}

export function PriorityTip({ p, children }: { p: Priority; children: React.ReactElement }) {
  return (
    <Tip label={PRIORITY_LABEL[p]} shortcut={["P"]} tipKey="priority">
      {children}
    </Tip>
  );
}
export function StatusTip({ s, children }: { s: Status; children: React.ReactElement }) {
  return (
    <Tip label={STATUS_LABEL[s]} shortcut={["S"]} tipKey="status">
      {children}
    </Tip>
  );
}

export { Check, X };
