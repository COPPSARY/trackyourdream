"use client";

import * as React from "react";
import { Dices, RotateCcw } from "lucide-react";
import { ACCESSORIES, BACKGROUNDS, BODIES, COLORS, DEFAULT_AVATAR, EXTRAS, EYES, Hiro, randomAvatar, resolveColor, type HiroAvatar } from "./hiro";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "body", label: "Body" },
  { id: "color", label: "Color" },
  { id: "eyes", label: "Eyes" },
  { id: "extras", label: "Face" },
  { id: "accessory", label: "Accessory" },
  { id: "background", label: "Backdrop" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function AvatarBuilder({ value, onChange }: { value: HiroAvatar; onChange: (a: HiroAvatar) => void }) {
  const [tab, setTab] = React.useState<Tab>("body");
  const fill = resolveColor(value.color);
  const set = <K extends keyof HiroAvatar>(k: K, v: HiroAvatar[K]) => onChange({ ...value, [k]: v });

  const options: { id: string; patch: Partial<HiroAvatar>; selected: boolean; label: string }[] =
    tab === "body" ? (Object.keys(BODIES) as (keyof typeof BODIES)[]).map((b) => ({ id: b, label: b, patch: { body: b }, selected: value.body === b }))
    : tab === "color" ? Object.keys(COLORS).map((c) => ({ id: c, label: c, patch: { color: c }, selected: value.color === c }))
    : tab === "eyes" ? EYES.map((e) => ({ id: e, label: e, patch: { eyes: e }, selected: value.eyes === e }))
    : tab === "extras" ? EXTRAS.map((e) => ({ id: e, label: e.replace("-", " "), patch: { extras: e }, selected: value.extras === e }))
    : tab === "accessory" ? ACCESSORIES.map((a) => ({ id: a, label: a, patch: { accessory: a }, selected: value.accessory === a }))
    : BACKGROUNDS.map((b) => ({ id: b, label: b, patch: { background: b }, selected: value.background === b }));

  return (
    <div className="overflow-hidden rounded-xl border border-border-strong bg-surface">
      <div className="relative grid h-[260px] place-items-center overflow-hidden" style={{ background: `color-mix(in srgb, ${fill} 22%, var(--elevated))` }}>
        <Hiro avatar={value} size={190} withBackground track />
        <div className="absolute right-3 top-3 flex gap-1.5">
          <Tip label="Surprise me" tipKey="avatar-random"><button onClick={() => onChange(randomAvatar())} className="grid size-8 place-items-center rounded-md border border-border bg-surface text-muted hover:text-text" aria-label="Randomize"><Dices className="size-4" /></button></Tip>
          <Tip label="Reset" tipKey="avatar-reset"><button onClick={() => onChange(DEFAULT_AVATAR)} className="grid size-8 place-items-center rounded-md border border-border bg-surface text-muted hover:text-text" aria-label="Reset"><RotateCcw className="size-4" /></button></Tip>
        </div>
      </div>
      <div role="tablist" className="flex overflow-x-auto border-y border-border">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cn("relative h-10 flex-1 px-3 text-[14px] text-muted transition-colors hover:text-text", tab === t.id && "text-text after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent")}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2 p-3 sm:grid-cols-6">
        {options.map((o) => (
          <Tip key={o.id} label={o.label} tipKey="avatar-tile" side="bottom">
            <button
              onClick={() => onChange({ ...value, ...o.patch })}
              aria-pressed={o.selected}
              className={cn("grid aspect-square place-items-center rounded-xl border bg-elevated/60 transition-[transform,border-color] hover:scale-[1.04] active:scale-95", o.selected ? "border-accent ring-2 ring-accent/30" : "border-border")}
            >
              {tab === "color" ? (
                <span className="size-8 rounded-full border border-border-strong" style={{ background: COLORS[o.id as keyof typeof COLORS] }} />
              ) : tab === "background" ? (
                <Hiro avatar={{ ...value, background: o.id as HiroAvatar["background"] }} size={68} animate={false} withBackground />
              ) : (
                <Hiro avatar={{ ...value, ...o.patch }} size={68} animate={false} />
              )}
            </button>
          </Tip>
        ))}
        {tab === "color" && (
          <Tip label="Custom color" tipKey="avatar-custom">
            <label className="relative grid aspect-square cursor-pointer place-items-center rounded-xl border border-dashed border-border-strong text-[13px] text-muted hover:text-text">
              Hex
              <input type="color" value={fill.startsWith("#") ? fill : "#6e6af0"} onChange={(e) => set("color", e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Custom color" />
            </label>
          </Tip>
        )}
      </div>
    </div>
  );
}
