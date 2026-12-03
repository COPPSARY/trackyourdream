"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Avatar model (stored as JSON in hiro_settings.avatar) — SPEC §4.8.1 */
/* ------------------------------------------------------------------ */

export const BODIES = {
  round: "M50 6C75 6 94 26 94 52C94 77 75 94 50 94C25 94 6 77 6 52C6 26 25 6 50 6Z",
  cloud:
    "M32 90C15 90 5 76 9 63C1 50 11 33 27 36C28 18 46 8 60 14C75 8 93 21 88 39C100 51 94 75 77 77C73 91 50 95 32 90Z",
  heart:
    "M50 93C30 79 7 62 7 38C7 22 19 11 34 11C42 11 48 15 50 21C52 15 58 11 66 11C81 11 93 22 93 38C93 62 70 79 50 93Z",
  squircle:
    "M30 7H70C89 7 93 11 93 30V70C93 89 89 93 70 93H30C11 93 7 89 7 70V30C7 11 11 7 30 7Z",
  drop: "M50 5C66 27 91 43 91 64C91 82 73 94 50 94C27 94 9 82 9 64C9 43 34 27 50 5Z",
  lumpy:
    "M19 30C26 9 57 3 77 14C95 22 99 51 91 69C82 91 54 99 31 91C9 83 1 50 19 30Z",
  tall: "M50 3C73 3 83 22 83 46V66C83 85 68 97 50 97C32 97 17 85 17 66V46C17 22 27 3 50 3Z",
  wide: "M50 20C79 16 99 29 99 54C99 79 76 87 50 87C24 87 1 79 1 54C1 29 21 16 50 20Z",
} as const;
export type BodyId = keyof typeof BODIES;

export const COLORS = {
  teal: "#00b8a0",
  blue: "#0f86ff",
  purple: "#8b5cf6",
  black: "#0d0d0f",
  red: "#ff2d46",
  orange: "#ff6a00",
  green: "#4cc15a",
  pink: "#ff7ab8",
  yellow: "#ffcc1a",
  white: "#f5f5f3",
  indigo: "#6e6af0",
  sky: "#38c5ff",
} as const;
export type ColorId = keyof typeof COLORS;

export const EYES = [
  "pill",
  "round",
  "sleepy",
  "sparkle",
  "wink",
  "wide",
  "tilted",
  "tiny",
] as const;
export type EyesId = (typeof EYES)[number];

export const EXTRAS = ["none", "blush", "freckles", "glasses-round", "glasses-square", "brows"] as const;
export type ExtrasId = (typeof EXTRAS)[number];

export const ACCESSORIES = [
  "none",
  "cap",
  "headphones",
  "bow",
  "antenna",
  "halo",
  "sprout",
  "crown",
  "scarf",
] as const;
export type AccessoryId = (typeof ACCESSORIES)[number];

export const BACKGROUNDS = ["none", "solid", "dots", "grid", "confetti"] as const;
export type BackgroundId = (typeof BACKGROUNDS)[number];

export type HiroAvatar = {
  body: BodyId;
  /** a ColorId or a custom #hex */
  color: ColorId | string;
  eyes: EyesId;
  extras: ExtrasId;
  accessory: AccessoryId;
  background: BackgroundId;
};

export const DEFAULT_AVATAR: HiroAvatar = {
  body: "round",
  color: "indigo",
  eyes: "pill",
  extras: "none",
  accessory: "none",
  background: "none",
};

export type HiroMood =
  | "idle"
  | "listening"
  | "thinking"
  | "success"
  | "nudge"
  | "sleepy"
  | "error"
  | "surprised"
  | "curious"
  | "love";

export function resolveColor(c: string): string {
  return c in COLORS ? COLORS[c as ColorId] : c;
}

function isLight(hex: string): boolean {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.72;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomAvatar(): HiroAvatar {
  return {
    body: pick(Object.keys(BODIES) as BodyId[]),
    color: pick(Object.keys(COLORS) as ColorId[]),
    eyes: pick(EYES),
    extras: pick(EXTRAS),
    accessory: pick(ACCESSORIES),
    background: pick(BACKGROUNDS),
  };
}

/* ------------------------------------------------------------------ */
/* Parts                                                               */
/* ------------------------------------------------------------------ */

function Eyes({ type, ink, mood }: { type: EyesId; ink: string; mood: HiroMood }) {
  // Mood overrides: happy arcs / sleepy lids / drooping
  if (mood === "success") {
    return (
      <g stroke={ink} strokeWidth={5} strokeLinecap="round" fill="none">
        <path d="M27 52Q35 41 43 52" />
        <path d="M57 52Q65 41 73 52" />
      </g>
    );
  }
  if (mood === "sleepy") {
    return (
      <g stroke={ink} strokeWidth={4.5} strokeLinecap="round" fill="none">
        <path d="M28 50Q35 56 43 50" />
        <path d="M57 50Q65 56 72 50" />
      </g>
    );
  }

  if (mood === "surprised" || mood === "nudge") {
    return (
      <g>
        {[35, 65].map((x) => (
          <g key={x}>
            <circle cx={x} cy={46} r={11} fill={ink} />
            <circle cx={x - 3.5} cy={42} r={3} fill={ink === "#ffffff" ? "#141416" : "#fff"} />
          </g>
        ))}
        <ellipse cx={50} cy={68} rx={5} ry={6.5} fill={ink} />
      </g>
    );
  }
  if (mood === "love") {
    return (
      <g fill={ink}>
        {[35, 65].map((x) => (
          <path key={x} d={`M${x} 57C${x - 15} 47 ${x - 9} 35 ${x} 43C${x + 9} 35 ${x + 15} 47 ${x} 57Z`} />
        ))}
      </g>
    );
  }
  if (mood === "curious") {
    return (
      <g fill={ink}>
        <circle cx={35} cy={47} r={10} />
        <circle cx={65} cy={49} r={5.5} />
        <path d="M57 36L73 33" stroke={ink} strokeWidth={3.5} strokeLinecap="round" />
      </g>
    );
  }

  const droop = mood === "error";
  const lx = type === "wide" ? 27 : 36;
  const rx = type === "wide" ? 73 : 64;
  const y = 48;

  switch (type) {
    case "round":
      return (
        <g fill={ink}>
          <circle cx={lx} cy={y} r={7.5} />
          <circle cx={rx} cy={y} r={7.5} />
        </g>
      );
    case "tiny":
      return (
        <g fill={ink}>
          <circle cx={lx} cy={y} r={4.2} />
          <circle cx={rx} cy={y} r={4.2} />
        </g>
      );
    case "sparkle":
      return (
        <g>
          <circle cx={lx} cy={y} r={9} fill={ink} />
          <circle cx={rx} cy={y} r={9} fill={ink} />
          <circle cx={lx - 3} cy={y - 3} r={2.6} fill="#fff" />
          <circle cx={rx - 3} cy={y - 3} r={2.6} fill="#fff" />
          <circle cx={lx + 3} cy={y + 3} r={1.2} fill="#fff" />
          <circle cx={rx + 3} cy={y + 3} r={1.2} fill="#fff" />
        </g>
      );
    case "sleepy":
      return (
        <g fill={ink}>
          <path d={`M${lx - 8} ${y}a8 8 0 0 0 16 0z`} />
          <path d={`M${rx - 8} ${y}a8 8 0 0 0 16 0z`} />
        </g>
      );
    case "wink":
      return (
        <g>
          <rect x={lx - 4.5} y={y - 11} width={9} height={22} rx={4.5} fill={ink} transform={`rotate(-14 ${lx} ${y})`} />
          <path
            d={`M${rx - 8} ${y + 2}Q${rx} ${y - 8} ${rx + 8} ${y + 2}`}
            stroke={ink}
            strokeWidth={5}
            strokeLinecap="round"
            fill="none"
          />
        </g>
      );
    case "tilted":
      return (
        <g fill={ink}>
          <rect x={lx - 4.5} y={y - 11} width={9} height={22} rx={4.5} transform={`rotate(-28 ${lx} ${y})`} />
          <rect x={rx - 4.5} y={y - 11} width={9} height={22} rx={4.5} transform={`rotate(-28 ${rx} ${y})`} />
        </g>
      );
    case "pill":
    case "wide":
    default:
      return (
        <g fill={ink}>
          <rect
            x={lx - 4.5}
            y={y - 11}
            width={9}
            height={22}
            rx={4.5}
            transform={`rotate(${droop ? 18 : -14} ${lx} ${y})`}
          />
          <rect
            x={rx - 4.5}
            y={y - 11}
            width={9}
            height={22}
            rx={4.5}
            transform={`rotate(${droop ? -18 : -14} ${rx} ${y})`}
          />
        </g>
      );
  }
}

function Extras({ type, ink }: { type: ExtrasId; ink: string }) {
  switch (type) {
    case "blush":
      return (
        <g fill="#ff5d8f" opacity={0.45}>
          <ellipse cx={22} cy={62} rx={7} ry={4.5} />
          <ellipse cx={78} cy={62} rx={7} ry={4.5} />
        </g>
      );
    case "freckles":
      return (
        <g fill={ink} opacity={0.55}>
          {[
            [28, 62], [34, 65], [40, 62],
            [60, 62], [66, 65], [72, 62],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} />
          ))}
        </g>
      );
    case "glasses-round":
      return (
        <g fill="none" stroke={ink} strokeWidth={2.6}>
          <circle cx={36} cy={48} r={13} />
          <circle cx={64} cy={48} r={13} />
          <path d="M49 47Q50 44 51 47" />
        </g>
      );
    case "glasses-square":
      return (
        <g fill="none" stroke={ink} strokeWidth={2.6} strokeLinejoin="round">
          <rect x={22} y={36} width={26} height={22} rx={5} />
          <rect x={52} y={36} width={26} height={22} rx={5} />
          <path d="M48 45H52" />
        </g>
      );
    case "brows":
      return (
        <g stroke={ink} strokeWidth={3} strokeLinecap="round">
          <path d="M28 33L42 30" />
          <path d="M58 30L72 33" />
        </g>
      );
    default:
      return null;
  }
}

function Accessory({ type, color }: { type: AccessoryId; color: string }) {
  switch (type) {
    case "cap":
      return (
        <g>
          <path d="M22 26C24 6 76 6 78 26Z" fill="#2f9e44" />
          <path d="M60 24H92Q90 32 70 30Z" fill="#237a35" />
          <circle cx={50} cy={10} r={2.6} fill="#237a35" />
        </g>
      );
    case "headphones":
      return (
        <g>
          <path d="M14 52C8 18 92 18 86 52" fill="none" stroke="#222" strokeWidth={5} strokeLinecap="round" />
          <rect x={7} y={44} width={12} height={22} rx={6} fill="#222" />
          <rect x={81} y={44} width={12} height={22} rx={6} fill="#222" />
        </g>
      );
    case "bow":
      return (
        <g fill="#ff4d8d">
          <path d="M66 12L84 4V22Z" />
          <path d="M66 12L48 4V22Z" />
          <circle cx={66} cy={12} r={4.5} fill="#d62d6c" />
        </g>
      );
    case "antenna":
      return (
        <g>
          <path d="M50 8Q50 -4 60 -6" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
          <circle cx={61} cy={-7} r={5} fill="#ffcc1a" />
        </g>
      );
    case "halo":
      return <ellipse cx={50} cy={4} rx={20} ry={5.5} fill="none" stroke="#ffcc1a" strokeWidth={3.5} />;
    case "sprout":
      return (
        <g>
          <path d="M50 10Q50 -2 50 -6" stroke="#2f9e44" strokeWidth={3} fill="none" strokeLinecap="round" />
          <path d="M50 -4C40 -14 30 -8 32 0C40 2 46 0 50 -4Z" fill="#4cc15a" />
          <path d="M50 -4C60 -14 70 -8 68 0C60 2 54 0 50 -4Z" fill="#37a447" />
        </g>
      );
    case "crown":
      return (
        <path d="M30 18L34 2L42 12L50 0L58 12L66 2L70 18Z" fill="#ffcc1a" stroke="#d9a400" strokeWidth={1.5} strokeLinejoin="round" />
      );
    case "scarf":
      return (
        <g>
          <path d="M18 78Q50 92 82 78L84 88Q50 102 16 88Z" fill="#ff4d4d" />
          <path d="M68 86L78 104L66 102Z" fill="#d93a3a" />
        </g>
      );
    default:
      return null;
  }
}

function BackgroundArt({ type, tint }: { type: BackgroundId; tint: string }) {
  if (type === "none") return null;
  return (
    <g>
      <rect x={-20} y={-20} width={140} height={150} fill={tint} opacity={type === "solid" ? 0.18 : 0.12} />
      {type === "dots" &&
        Array.from({ length: 36 }).map((_, i) => (
          <circle key={i} cx={(i % 6) * 22 - 6} cy={Math.floor(i / 6) * 22 - 6} r={2.2} fill={tint} opacity={0.35} />
        ))}
      {type === "grid" && (
        <g stroke={tint} opacity={0.28} strokeWidth={1}>
          {Array.from({ length: 7 }).map((_, i) => (
            <path key={`v${i}`} d={`M${i * 20 - 10} -20V120`} />
          ))}
          {Array.from({ length: 7 }).map((_, i) => (
            <path key={`h${i}`} d={`M-20 ${i * 20 - 10}H120`} />
          ))}
        </g>
      )}
      {type === "confetti" &&
        [
          [10, 14, 8], [86, 20, -20], [8, 80, 30], [90, 84, 10], [78, 6, 0], [18, 40, 45],
        ].map(([x, y, r], i) => (
          <rect key={i} x={x} y={y} width={6} height={3} rx={1.5} fill={tint} opacity={0.55} transform={`rotate(${r} ${x} ${y})`} />
        ))}
    </g>
  );
}

/** Comic-style mark above the head. */
function Emote({ mood }: { mood: HiroMood }) {
  const pop: React.CSSProperties = { animation: "hiro-pop 0.35s cubic-bezier(.2,1.6,.4,1) both", transformBox: "fill-box", transformOrigin: "50% 100%" };
  const bubble = (char: string, bg: string) => (
    <g style={pop}>
      <circle cx={88} cy={6} r={15} fill={bg} stroke="var(--surface, #fff)" strokeWidth={3} />
      <text x={88} y={13} textAnchor="middle" fontSize={21} fontWeight={700} fill="#fff">{char}</text>
    </g>
  );
  if (mood === "surprised" || mood === "nudge") return bubble("!", "#ff4d3d");
  if (mood === "curious" || mood === "error") return bubble("?", "#ff9f1a");
  if (mood === "love") return bubble("♥", "#ff4d8d");
  if (mood === "thinking")
    return (
      <g fill="var(--muted, #888)">
        {[0, 1, 2].map((i) => (
          <circle key={i} cx={74 + i * 12} cy={2 - i * 3} r={3 + i} style={{ animation: `hiro-dot 1s ${i * 0.15}s ease-in-out infinite` }} />
        ))}
      </g>
    );
  if (mood === "sleepy")
    return (
      <g fill="var(--muted, #888)" fontWeight={700}>
        <text x={76} y={14} fontSize={14} style={{ animation: "hiro-z 2.4s ease-in-out infinite" }}>z</text>
        <text x={88} y={2} fontSize={19} style={{ animation: "hiro-z 2.4s .6s ease-in-out infinite" }}>z</text>
      </g>
    );
  if (mood === "success")
    return (
      <g fill="#ffc21a" style={pop}>
        <path d="M90 -8L93 2L103 5L93 8L90 18L87 8L77 5L87 2Z" />
        <path d="M8 8L10 14L16 16L10 18L8 24L6 18L0 16L6 14Z" />
      </g>
    );
  return null;
}

/* ------------------------------------------------------------------ */
/* Hiro                                                                */
/* ------------------------------------------------------------------ */

export type HiroProps = {
  avatar?: Partial<HiroAvatar>;
  mood?: HiroMood;
  size?: number | string;
  /** eyes follow the pointer (direct DOM, no re-render) */
  track?: boolean;
  /** draw background art inside the SVG (builder preview / avatar tile) */
  withBackground?: boolean;
  /** idle float + blink */
  animate?: boolean;
  className?: string;
  title?: string;
};

export function Hiro({
  avatar,
  mood = "idle",
  size = 40,
  track = false,
  withBackground = false,
  animate = true,
  className,
  title,
}: HiroProps) {
  const a: HiroAvatar = { ...DEFAULT_AVATAR, ...avatar };
  const fill = resolveColor(a.color);
  const ink = isLight(fill) ? "#141416" : "#ffffff";
  const eyesRef = React.useRef<SVGGElement>(null);
  const svgRef = React.useRef<SVGSVGElement>(null);

  React.useEffect(() => {
    if (!track) return;
    const onMove = (e: PointerEvent) => {
      const svg = svgRef.current;
      const eyes = eyesRef.current;
      if (!svg || !eyes) return;
      const r = svg.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / 220);
      eyes.style.transform = `translate(${(dx / d) * 5 * k}px, ${(dy / d) * 4 * k}px)`;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [track]);

  const moodAnim: Record<HiroMood, string> = {
    idle: "hiro-float 4.5s ease-in-out infinite",
    listening: "hiro-float 2.2s ease-in-out infinite",
    thinking: "hiro-wobble 1.2s ease-in-out infinite",
    success: "hiro-bounce 0.5s ease-out 1",
    nudge: "hiro-wobble 0.6s ease-in-out 3",
    sleepy: "hiro-float 6s ease-in-out infinite",
    error: "hiro-wobble 0.5s ease-in-out 2",
    surprised: "hiro-jump 0.55s ease-out 1",
    curious: "hiro-wobble 1.6s ease-in-out infinite",
    love: "hiro-bounce 0.6s ease-out 2",
  };

  // each instance blinks and glances on its own clock, so a group never moves in lockstep
  const id = React.useId();
  const offset = (id.split("").reduce((n, c) => n + c.charCodeAt(0), 0) % 40) / 10;
  const canBlink = !["success", "sleepy", "love", "surprised", "nudge"].includes(mood);

  const eyeShift =
    mood === "thinking" ? "translate(5px,-3px)" : mood === "listening" ? "translate(0,2px)" : undefined;

  return (
    <svg
      ref={svgRef}
      viewBox="-8 -12 116 124"
      width={size}
      height={size}
      role="img"
      aria-label={title ?? "Hiro"}
      className={cn("shrink-0 overflow-visible", className)}
      style={{
        animation: animate ? moodAnim[mood] : undefined,
        transformOrigin: "50% 60%",
        transformBox: "fill-box",
      }}
    >
      {title ? <title>{title}</title> : null}
      {withBackground && <BackgroundArt type={a.background} tint={fill} />}
      <path d={BODIES[a.body]} fill={fill} />
      <g
        ref={eyesRef}
        style={{
          transition: "transform 120ms ease-out",
          transform: eyeShift,
        }}
      >
        <g
          style={{
            transformBox: "fill-box",
            transformOrigin: "center",
            animation: animate && canBlink ? `hiro-blink 4.2s -${offset}s infinite` : undefined,
          }}
        >
          <g style={{ animation: animate && mood === "idle" && !track ? `hiro-look 9s -${offset}s ease-in-out infinite` : undefined }}>
            <Eyes type={a.eyes} ink={ink} mood={mood} />
          </g>
        </g>
        <Extras type={a.extras} ink={ink} />
      </g>
      <Accessory type={a.accessory} color={fill} />
      {animate && <Emote key={mood} mood={mood} />}
    </svg>
  );
}
