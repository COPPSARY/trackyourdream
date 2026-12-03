"use client";

import * as React from "react";
import { Dialog } from "radix-ui";
import { useStore } from "@/lib/store";
import { Hiro, type HiroMood } from "@/components/hiro/hiro";
import { Typed } from "@/components/hiro/liveliness";
import { cn } from "@/lib/utils";

type Step = { target?: string; mood: HiroMood; title: string; text: (name: string) => string };

const STEPS: Step[] = [
  { mood: "love", title: "Hi there!", text: (n) => `I'm ${n}, your to-do buddy. Want a quick look around? It takes less than a minute.` },
  { target: "new-task", mood: "success", title: "Add a task", text: () => "Press New task or the C key and type it like you'd say it: “call mom friday 5pm”." },
  { target: "nav", mood: "curious", title: "Find your way", text: () => "Today is what matters now. Upcoming and All tasks hold the rest, then Notes, Calendar and Inbox." },
  { target: "chat", mood: "listening", title: "Talk to me", text: () => "In Agent mode I add and change tasks. In Ask mode I only answer. Try “what's on Friday?” once your calendar is connected." },
  { target: "attach", mood: "surprised", title: "Hand me files", text: () => "Attach a PDF, Word, PowerPoint or picture. In Agent mode I can turn it into notes or to-dos." },
  { target: "settings", mood: "love", title: "Make me yours", text: () => "In Settings you can change my look, name and tone, or replay this tour. That's it, have fun!" },
];

type Box = { top: number; left: number; width: number; height: number };

/** Where the highlighted control is, or null when it isn't on screen (phones, hidden panels). */
function useTarget(target?: string) {
  const [box, setBox] = React.useState<Box | null>(null);
  React.useEffect(() => {
    const measure = () => {
      const el = target ? [...document.querySelectorAll(`[data-tour="${target}"]`)].find((e) => e.getClientRects().length) : undefined;
      if (!el) return setBox(null);
      const r = el.getBoundingClientRect();
      setBox({ top: r.top - 4, left: r.left - 4, width: r.width + 8, height: r.height + 8 });
    };
    const frame = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("resize", measure); };
  }, [target]);
  return box;
}

function Tour() {
  const hiro = useStore((s) => s.hiro);
  const [i, setI] = React.useState(0);
  const step = STEPS[i];
  const box = useTarget(step.target);
  const last = i === STEPS.length - 1;
  const finish = () => useStore.getState().set({ onboarded: true });

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) finish(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className={cn("fixed inset-0 z-[60]", !box && "bg-black/55")} />
        {box && <div aria-hidden className="pointer-events-none fixed z-[60] rounded-2xl border-2 border-accent shadow-[0_0_0_100vmax_rgb(0_0_0/0.55)] transition-all duration-300 motion-reduce:transition-none" style={box} />}
        <Dialog.Content
          // keeps the app's single-key shortcuts from firing behind the tour
          onKeyDown={(e) => { if (e.key !== "Escape") e.stopPropagation(); }}
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed left-1/2 top-1/2 z-[61] w-[min(360px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border-strong bg-surface p-5 text-center shadow-pop outline-none"
        >
          <div className="flex justify-center"><Hiro key={i} size={96} avatar={hiro.avatar} mood={step.mood} /></div>
          <Dialog.Title className="mt-2 text-[20px] font-bold tracking-tight">{step.title}</Dialog.Title>
          <Dialog.Description className="mt-1.5 min-h-[72px] text-[15px] leading-6 text-muted">
            <Typed key={i} text={step.text(hiro.name)} onStep={() => {}} onDone={() => {}} />
          </Dialog.Description>
          <div className="mt-3 flex justify-center gap-1.5" aria-label={`Step ${i + 1} of ${STEPS.length}`} role="img">
            {STEPS.map((s, n) => <span key={s.title} className={cn("h-1.5 rounded-full transition-all", n === i ? "w-5 bg-accent" : "w-1.5 bg-border-strong")} />)}
          </div>
          <div className="mt-4 flex items-center gap-2">
            {!last && <button onClick={finish} className="h-10 rounded-xl px-3 text-[14px] text-muted hover:bg-hover">Skip tour</button>}
            <div className="ml-auto flex gap-2">
              {i > 0 && <button onClick={() => setI(i - 1)} className="h-10 rounded-xl border border-border-strong px-4 text-[14px]">Back</button>}
              <button onClick={() => (last ? finish() : setI(i + 1))} className="h-10 rounded-xl bg-accent px-5 text-[14px] font-bold text-accent-fg">{last ? "Let's go" : i === 0 ? "Show me" : "Next"}</button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Hiro's walkthrough: shown once per browser, skippable, replayable from Settings. */
export function Onboarding() {
  const onboarded = useStore((s) => s.onboarded);
  return onboarded ? null : <Tour />;
}
