"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { useStore } from "@/lib/store";
import { resolveColor } from "@/components/hiro/hiro";

/** Hiro's body color becomes the app accent (SPEC §6). Direct DOM write — no re-render, no flash. */
export function AccentSync() {
  const color = useStore((s) => s.hiro.avatar.color);
  const { resolvedTheme } = useTheme();
  React.useEffect(() => {
    let c = resolveColor(color);
    const r = document.documentElement.style;
    if (color === "indigo") {
      r.removeProperty("--accent"); r.removeProperty("--accent-soft"); r.removeProperty("--accent-fg");
      return;
    }
    const h = c.replace("#", "");
    const n = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
    const lum = (0.299 * parseInt(n.slice(0, 2), 16) + 0.587 * parseInt(n.slice(2, 4), 16) + 0.114 * parseInt(n.slice(4, 6), 16)) / 255;
    const dark = resolvedTheme === "dark";
    // too close to the background to see: use the default accent instead
    if (dark ? lum < 0.2 : lum > 0.85) {
      r.removeProperty("--accent"); r.removeProperty("--accent-soft"); r.removeProperty("--accent-fg");
      return;
    }
    // pale colors get deepened on light backgrounds
    const deepen = !dark && lum > 0.55;
    if (deepen) c = `color-mix(in srgb, ${c} 62%, black)`;
    r.setProperty("--accent", c);
    r.setProperty("--accent-soft", `color-mix(in srgb, ${c} 16%, transparent)`);
    r.setProperty("--accent-fg", !deepen && lum > 0.65 ? "#111" : "#fff");
  }, [color, resolvedTheme]);
  return null;
}
