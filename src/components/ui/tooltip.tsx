"use client";

import * as React from "react";
import { Tooltip as T } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Adaptive tooltips (SPEC §5)
 * - cold: 250ms. Once any tooltip has been open, moving to another within 400ms is instant (Radix skipDelay).
 * - frequency: per-key view count in localStorage. >=5 views → 120ms, >=20 → 60ms (never 0 on cold).
 */
const COLD = 250;
const WARM_WINDOW = 400;
const LS_KEY = "tyd.tipViews";

let counts: Record<string, number> | null = null;
function load() {
  if (counts) return counts;
  try {
    counts = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  } catch {
    counts = {};
  }
  return counts!;
}
let saveTimer: ReturnType<typeof setTimeout> | undefined;
function bump(key: string) {
  const c = load();
  c[key] = (c[key] ?? 0) + 1;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(c));
    } catch {}
  }, 1000);
}
function delayFor(key: string) {
  const n = load()[key] ?? 0;
  return n >= 20 ? 60 : n >= 5 ? 120 : COLD;
}

export function TipProvider({ children }: { children: React.ReactNode }) {
  return (
    <T.Provider delayDuration={COLD} skipDelayDuration={WARM_WINDOW} disableHoverableContent>
      {children}
    </T.Provider>
  );
}

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-[4px] border border-border-strong bg-elevated px-1 font-mono text-[12px] leading-none text-muted",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export type TipProps = {
  label: React.ReactNode;
  /** secondary muted line, e.g. "in 3 days" */
  hint?: React.ReactNode;
  /** keys, e.g. ["⌘", "K"] */
  shortcut?: string[];
  /** stable id for frequency weighting; defaults to string label */
  tipKey?: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  disabled?: boolean;
  children: React.ReactElement;
};

export function Tip({ label, hint, shortcut, tipKey, side = "top", align = "center", disabled, children }: TipProps) {
  const key = tipKey ?? (typeof label === "string" ? label : "tip");
  const [delay, setDelay] = React.useState(COLD);
  if (disabled) return children;
  return (
    <T.Root
      delayDuration={delay}
      onOpenChange={(o) => {
        if (o) bump(key);
        else setDelay(delayFor(key));
      }}
    >
      <T.Trigger
        asChild
        onPointerEnter={() => setDelay(delayFor(key))}
        onPointerDown={(e) => {
          // dismiss on click so it doesn't pop over what you just did
          (e.currentTarget as HTMLElement).blur?.();
        }}
      >
        {children}
      </T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            "z-[100] flex max-w-[280px] items-center gap-2 rounded-md border border-border-strong bg-surface px-2 py-1 text-[14px] leading-4 text-text shadow-pop",
            // warm (instant-open): no animation so hopping between items feels immediate
            "data-[state=delayed-open]:animate-[tip-in_90ms_ease-out]",
          )}
        >
          <span className="flex flex-col">
            <span>{label}</span>
            {hint ? <span className="text-muted">{hint}</span> : null}
          </span>
          {shortcut?.length ? (
            <span className="flex items-center gap-0.5">
              {shortcut.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </span>
          ) : null}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
