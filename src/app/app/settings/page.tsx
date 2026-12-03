"use client";

import { useStore } from "@/lib/store";
import { useHydrated } from "@/components/app/atoms";
import { AvatarBuilder } from "@/components/hiro/avatar-builder";
import { ThemeToggle } from "@/components/app/theme-toggle";
import type { HiroSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-elevated/50 p-0.5">
      {options.map((o) => (
        <button key={o.v} title={o.hint} onClick={() => onChange(o.v)} className={cn("h-7 rounded-md px-3 text-[14px] text-muted transition-colors", value === o.v && "bg-surface text-text shadow-sm")}>{o.label}</button>
      ))}
    </div>
  );
}

function Row({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-b border-border py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="max-w-[44ch]"><div className="text-[15px] font-medium">{title}</div>{desc && <div className="mt-0.5 text-[14px] text-muted">{desc}</div>}</div>
      {children}
    </div>
  );
}

export default function SettingsPage() {
  const hydrated = useHydrated();
  const hiro = useStore((s) => s.hiro);
  const setHiro = useStore((s) => s.setHiro);
  if (!hydrated) return null;
  const p = (patch: Partial<HiroSettings>) => setHiro(patch);

  return (
    <div className="space-y-6 px-4 py-6 sm:px-5">
      <section>
        <h2 className="mb-1 text-[17px] font-semibold tracking-tight">Make Hiro yours</h2>
        <p className="mb-3 text-[15px] text-muted">Changes apply instantly. Hiro&apos;s color also becomes your accent.</p>
        <AvatarBuilder value={hiro.avatar} onChange={(avatar) => p({ avatar })} />
      </section>

      <section>
        <h2 className="text-[17px] font-semibold tracking-tight">Personality &amp; autonomy</h2>
        <Row title="Name"><input value={hiro.name} onChange={(e) => p({ name: e.target.value })} maxLength={16} className="h-8 w-48 rounded-md border border-border bg-transparent px-2 text-[15px] outline-none focus:border-accent" /></Row>
        <Row title="Tone" desc="How Hiro talks to you.">
          <Seg value={hiro.tone} onChange={(tone) => p({ tone })} options={[{ v: "concise", label: "Concise" }, { v: "friendly", label: "Friendly" }, { v: "direct", label: "Direct" }, { v: "coach", label: "Coach" }]} />
        </Row>
        <Row title="Autonomy" desc="Ask first: confirms before changing things. Do & tell: acts, then shows what it did (undoable).">
          <Seg value={hiro.autonomy} onChange={(autonomy) => p({ autonomy })} options={[{ v: "ask", label: "Ask first" }, { v: "do_tell", label: "Do & tell" }, { v: "silent", label: "Silent" }]} />
        </Row>
        <Row title="Flag stale tasks after" desc="In-progress tasks you haven't touched for this long get a nudge.">
          <div className="flex items-center gap-2"><input type="number" min={1} max={30} value={hiro.staleDays} onChange={(e) => p({ staleDays: Math.max(1, Number(e.target.value) || 3) })} className="h-8 w-16 rounded-md border border-border bg-transparent px-2 font-mono text-[15px] outline-none focus:border-accent" /><span className="text-[14px] text-muted">days</span></div>
        </Row>
        <Row title="Custom instructions" desc="Added to Hiro's brain. e.g. “I work late; never remind me before 10am.”">
          <textarea value={hiro.customPrompt} onChange={(e) => p({ customPrompt: e.target.value })} rows={3} className="w-full rounded-md border border-border bg-transparent p-2 text-[15px] outline-none focus:border-accent sm:w-72" />
        </Row>
        <Row title="Tour" desc={`Let ${hiro.name} walk you through the app again.`}><button onClick={() => useStore.getState().set({ onboarded: false })} className="h-8 rounded-md border border-border px-3 text-[14px] hover:bg-hover">Replay tour</button></Row>
        <Row title="Theme" desc="Light, dark or follow your system."><ThemeToggle className="grid size-8 place-items-center rounded-md border border-border text-muted hover:bg-hover" /></Row>
      </section>
    </div>
  );
}
