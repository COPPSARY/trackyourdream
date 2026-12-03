"use client";

import * as React from "react";
import { useStore } from "@/lib/store";
import type { HiroMood } from "./hiro";

export type Quip = { mood: HiroMood; line: string };

const IDLE: Quip[] = [
  { mood: "curious", line: "whatcha working on?" },
  { mood: "love", line: "you've got this ♥" },
  { mood: "success", line: "tiny steps count!" },
  { mood: "surprised", line: "oh! you're still here!" },
  { mood: "listening", line: "I'm all ears" },
  { mood: "curious", line: "had some water yet?" },
  { mood: "success", line: "la la la ♪" },
  { mood: "sleepy", line: "*yawn*" },
  { mood: "nudge", line: "psst… pick one thing" },
];

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** Written on the device from the task list: no model call, nothing leaves the browser. */
function nextQuip(previous?: string): Quip {
  const open = useStore.getState().tasks.filter((t) => t.status !== "done" && t.status !== "canceled" && t.dueAt);
  const today = new Date().toDateString();
  const late = open.filter((t) => new Date(t.dueAt!) < new Date(today)).length;
  const due = open.filter((t) => new Date(t.dueAt!).toDateString() === today).length;
  const aware: Quip[] = [
    ...(late ? [{ mood: "nudge" as const, line: `${late} overdue… shall we?` }] : []),
    ...(due ? [{ mood: "curious" as const, line: `${due} due today!` }] : []),
  ];
  const pool = aware.length && Math.random() < 0.4 ? aware : IDLE;
  const fresh = pool.filter((q) => q.line !== previous);
  return pick(fresh.length ? fresh : IDLE);
}

/** Every so often, while nothing else is going on, Hiro pipes up on its own. */
export function useQuips(active: boolean) {
  const [quip, setQuip] = React.useState<Quip | null>(null);
  React.useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    let previous: string | undefined;
    const wait = (ms: number) => {
      timer = setTimeout(() => {
        if (document.hidden) return wait(ms);
        const q = nextQuip(previous);
        previous = q.line;
        setQuip(q);
        timer = setTimeout(() => {
          setQuip(null);
          wait(14_000 + Math.random() * 20_000);
        }, 4500);
      }, ms);
    };
    wait(6000);
    return () => {
      clearTimeout(timer);
      setQuip(null);
    };
  }, [active]);
  return active ? quip : null;
}

const BUSY: Quip[] = [
  { mood: "thinking", line: "thinking…" },
  { mood: "curious", line: "hmm, let me see…" },
  { mood: "thinking", line: "working on it…" },
  { mood: "listening", line: "almost there…" },
];
const TALKING: Quip[] = [
  { mood: "listening", line: "typing…" },
  { mood: "success", line: "typing…" },
];

/** Changing faces while Hiro is waiting for an answer or typing it out. */
export function useBusyFace(state: "thinking" | "typing" | null) {
  const [step, setStep] = React.useState(0);
  React.useEffect(() => {
    if (!state) return;
    const t = setInterval(() => setStep((n) => n + 1), state === "typing" ? 450 : 1500);
    return () => clearInterval(t);
  }, [state]);
  if (!state) return null;
  const faces = state === "typing" ? TALKING : BUSY;
  return faces[step % faces.length];
}

/** Reveals a reply bit by bit; long ones go faster so it never takes more than about two seconds. */
export function Typed({ text, onStep, onDone }: { text: string; onStep: () => void; onDone: () => void }) {
  const [length, setLength] = React.useState(0);
  const callbacks = React.useRef({ onStep, onDone });
  React.useEffect(() => { callbacks.current = { onStep, onDone }; });
  React.useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const size = still ? text.length : Math.max(1, Math.ceil(text.length / 70));
    let n = 0;
    const t = setInterval(() => {
      n = Math.min(text.length, n + size);
      setLength(n);
      callbacks.current.onStep();
      if (n >= text.length) {
        clearInterval(t);
        callbacks.current.onDone();
      }
    }, 28);
    return () => clearInterval(t);
  }, [text]);
  return <><span aria-hidden>{text.slice(0, length)}</span><span className="sr-only">{text}</span></>;
}
