"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Monitor } from "lucide-react";
import { Tip } from "@/components/ui/tooltip";
import { useHydrated } from "./atoms";

const order = ["system", "light", "dark"] as const;

export function ThemeToggle({ className }: { className?: string }) {
  const { theme = "system", setTheme } = useTheme();
  const mounted = useHydrated();
  const next = order[(order.indexOf(theme as (typeof order)[number]) + 1) % order.length];
  const Icon = !mounted ? Monitor : theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        setTheme(next);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, setTheme]);

  return (
    <Tip label={`Theme: ${mounted ? theme : "system"}`} hint={`Switch to ${next}`} shortcut={["⌘", "⇧", "L"]}>
      <button
        type="button"
        onClick={() => setTheme(next)}
        aria-label="Toggle theme"
        className={
          className ??
          "grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-text"
        }
      >
        <Icon className="size-4" strokeWidth={1.5} />
      </button>
    </Tip>
  );
}
