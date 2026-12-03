"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { Command as CommandIcon, NotebookPen, CalendarClock, MessageCircle, CalendarDays, Inbox, ListTodo, Layers, Settings, Plus, PanelLeft, Sun, LogOut, Hash } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated } from "./atoms";
import { Tip, Kbd } from "@/components/ui/tooltip";
import { ThemeToggle } from "./theme-toggle";
import { Hiro } from "@/components/hiro/hiro";
import { Logo } from "@/components/logo";
import { QuickAdd } from "./quick-add";
import { ShortcutsHelp } from "./shortcuts-help";
import { TaskDetail } from "./task-detail";
import { HiroPanel } from "./hiro-panel";
import { deleteWithUndo } from "./task-row";
import { cn } from "@/lib/utils";
import { Onboarding } from "./onboarding";
import { flushSync, useSync } from "@/lib/sync";

const NAV = [
  { href: "/app/today", label: "Today", icon: Sun, keys: ["G", "T"] },
  { href: "/app/upcoming", label: "Upcoming", icon: CalendarClock, keys: ["G", "U"] },
  { href: "/app/all", label: "All tasks", icon: Layers, keys: ["G", "A"] },
  { href: "/app/notes", label: "Notes", icon: NotebookPen, keys: ["G", "N"] },
  { href: "/app/calendar", label: "Calendar", icon: CalendarDays, keys: ["G", "L"] },
  { href: "/app/inbox", label: "Inbox", icon: Inbox, keys: ["G", "I"] },
] as const;

const tabs = (...names: string[]) => names.map((name) => NAV.find((n) => n.href === `/app/${name}`)!);

function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

function openHiro() {
  const mobile = !window.matchMedia("(min-width: 1024px)").matches;
  useStore.getState().set(mobile ? { hiroOpen: true } : { panelOpen: true, selectedId: null });
  setTimeout(() => document.getElementById("hiro-input")?.focus(), 30);
}

function useShortcuts() {
  const router = useRouter();
  React.useEffect(() => {
    let g = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target) || document.querySelector("[role=dialog]")) return;
      const s = useStore.getState();
      const k = e.key.toLowerCase();
      const order: string[] = (window as unknown as { __tydFlat?: string[] }).__tydFlat ?? [];
      const idx = s.focusedId ? order.indexOf(s.focusedId) : -1;

      if (Date.now() - g < 900) {
        g = 0;
        const to = { i: "inbox", t: "today", u: "upcoming", a: "all", l: "calendar", n: "notes" }[k];
        if (to) { e.preventDefault(); router.push(`/app/${to}`); return; }
      }
      if (e.key === "?") { e.preventDefault(); s.set({ helpOpen: true }); return; }
      if (k === "g") { g = Date.now(); return; }
      if (k === "c") { e.preventDefault(); s.set({ quickAddOpen: true }); }
      else if (k === "/") { e.preventDefault(); openHiro(); }
      else if (k === "]") s.set({ panelOpen: !s.panelOpen, hiroOpen: false });
      else if (k === "[") s.set({ sidebarOpen: !s.sidebarOpen });
      else if (k === "j" || k === "arrowdown") { if (order.length) { e.preventDefault(); s.set({ focusedId: order[Math.min(order.length - 1, idx + 1)] }); } }
      else if (k === "k" || k === "arrowup") { if (order.length) { e.preventDefault(); s.set({ focusedId: order[Math.max(0, idx - 1)] }); } }
      else if (k === "escape") { if (s.selectedId) s.set({ selectedId: null }); else s.set({ focusedId: null }); }
      else if (s.focusedId) {
        const id = s.focusedId;
        if (k === "enter") { e.preventDefault(); s.set({ selectedId: id }); }
        else if (k === "x" || k === " ") { e.preventDefault(); s.toggleDone(id); }
        else if (k === "d") { e.preventDefault(); s.set({ pickerFor: `date:${id}` }); }
        else if (k === "p") { e.preventDefault(); s.set({ pickerFor: `pri:${id}` }); }
        else if (k === "s") { e.preventDefault(); s.set({ pickerFor: `status:${id}` }); }
        else if (k === "backspace" || k === "delete") { e.preventDefault(); deleteWithUndo(id); }
        else if (/^[0-4]$/.test(k)) { s.updateTask(id, { priority: Number(k) as 0 | 1 | 2 | 3 | 4 }); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
}

const TITLES: Record<string, string> = { notes: "Notes", calendar: "Calendar", inbox: "Inbox", today: "Today", upcoming: "Upcoming", all: "All tasks", settings: "Settings" };

const SYNC_LABEL = { loading: "Loading…", saving: "Saving…", saved: "Saved to your account", offline: "Not synced yet · retrying" };

export function Shell({ user, children }: { user: { id?: string; name?: string | null; email?: string | null }; children: React.ReactNode }) {
  useShortcuts();
  useSync(user.id);
  const owner = useStore((s) => s.sync.owner);
  const syncState = useStore((s) => s.syncState);
  const path = usePathname();
  const hydrated = useHydrated();
  const tasks = useStore((s) => s.tasks);
  const projects = useStore((s) => s.projects);
  const hiro = useStore((s) => s.hiro);
  const sidebarOpen = useStore((s) => s.sidebarOpen);
  const selectedId = useStore((s) => s.selectedId);
  const set = useStore((s) => s.set);
  const panelOpen = useStore((s) => s.panelOpen);
  const hiroOpen = useStore((s) => s.hiroOpen);
  const mood = useStore((s) => s.mood);
  const router = useRouter();

  const seg = path.split("/")[2] ?? "inbox";
  const projectView = path.startsWith("/app/project/") ? projects.find((p) => p.id === path.split("/")[3]) : undefined;
  const title = projectView?.name ?? TITLES[seg] ?? "";

  // prefetch all primary routes once so navigation is instant
  React.useEffect(() => { NAV.forEach((n) => router.prefetch(n.href)); router.prefetch("/app/settings"); }, [router]);

  const counts = React.useMemo(() => {
    const eod = new Date(); eod.setHours(23, 59, 59, 999);
    const open = tasks.filter((t) => t.status !== "done" && t.status !== "canceled");
    return {
      inbox: open.filter((t) => !t.dueAt && !t.projectId).length,
      today: open.filter((t) => t.dueAt && new Date(t.dueAt) <= eod).length,
    } as Record<string, number>;
  }, [tasks]);

  const link = (href: string, label: string, Icon: React.ElementType, keys?: readonly string[], count?: number) => {
    const active = path === href;
    return (
      <Tip key={href} label={label} shortcut={keys ? [...keys] : undefined} side="right" tipKey={`nav:${href}`}>
        <Link
          href={href}
          prefetch
          className={cn(
            "flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] text-muted transition-colors hover:bg-hover hover:text-text",
            active && "bg-hover text-text",
          )}
        >
          <Icon className="size-5 shrink-0" strokeWidth={1.8} />
          <span className="flex-1 truncate">{label}</span>
          {count ? <span className="font-mono text-[13px] text-dim">{count}</span> : null}
        </Link>
      </Tip>
    );
  };

  // wait for the account's things on a new device, and never flash another account's
  if (hydrated && user.id && owner !== user.id && !(owner === null && syncState === "offline")) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-bg">
        <Hiro size={72} avatar={hiro.avatar} mood="thinking" />
        <p role="status" className="text-[15px] text-muted">Getting your things…</p>
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      {/* Sidebar (desktop) */}
      {sidebarOpen && (
        <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-surface lg:flex">

          <div className="flex h-11 items-center gap-2 px-3">
            <Logo size={18} className="min-w-0 flex-1 pl-0.5" />
            <Tip label="Collapse sidebar" shortcut={["["]}>
              <button onClick={() => set({ sidebarOpen: false })} className="grid size-6 place-items-center rounded-md text-dim hover:bg-hover hover:text-text" aria-label="Collapse sidebar"><PanelLeft className="size-4" /></button>
            </Tip>
          </div>
          <div className="px-2 pb-2" data-tour="new-task">
            <Tip label="Quick add" hint="Capture a task in a sentence" shortcut={["C"]} side="right">
              <button onClick={() => set({ quickAddOpen: true })} className="flex h-11 w-full items-center gap-2 rounded-xl bg-accent px-3 text-[15px] font-bold text-accent-fg active:scale-[0.99]">
                <Plus className="size-5" strokeWidth={2.4} /> New task
                <span className="ml-auto"><Kbd className="border-white/30 bg-white/15 text-current">C</Kbd></span>
              </button>
            </Tip>
          </div>
          <nav className="flex flex-col gap-px px-2" data-tour="nav">
            {NAV.map((n) => link(n.href, n.label, n.icon, n.keys, hydrated ? counts[n.href.split("/")[2]] : 0))}
          </nav>
          <div className="mt-4 px-4 pb-1 text-[13px] font-medium text-dim">Projects</div>
          <nav className="flex flex-col gap-px px-2">
            {hydrated && projects.map((p) => (
              <Tip key={p.id} label={p.name} hint={`${tasks.filter((t) => t.projectId === p.id && t.status !== "done").length} open`} side="right" tipKey={`proj:${p.id}`}>
                <Link href={`/app/project/${p.id}`} className={cn("flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] text-muted hover:bg-hover hover:text-text", path === `/app/project/${p.id}` && "bg-hover text-text")}>
                  <Hash className="size-4" style={{ color: p.color }} strokeWidth={1.8} />
                  <span className="flex-1 truncate">{p.name}</span>
                </Link>
              </Tip>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-px border-t border-border p-2">
            <Tip label={`Talk to ${hiro.name}`} shortcut={["/"]} side="right">
              <button onClick={openHiro} className="flex h-10 items-center gap-2 rounded-md px-2 text-[15px] text-muted hover:bg-hover hover:text-text">
                <Hiro size={18} avatar={hiro.avatar} animate={false} />
                <span className="flex-1 text-left">{hiro.name}</span>
                <span className="size-1.5 rounded-full bg-success" />
              </button>
            </Tip>
            <div className="flex items-center gap-1">
              <div className="flex-1" data-tour="settings">{link("/app/settings", "Settings", Settings)}</div>
              <ThemeToggle />
              <Tip label="Sign out" side="top"><button onClick={async () => { await Promise.race([flushSync(), new Promise((r) => setTimeout(r, 4000))]); await fetch("/api/google/events", { method: "DELETE" }); await createClient().auth.signOut(); router.replace("/"); router.refresh(); }} className="grid size-8 place-items-center rounded-md text-muted hover:bg-hover hover:text-text" aria-label="Sign out"><LogOut className="size-4" strokeWidth={1.5} /></button></Tip>
            </div>
            <div className="truncate px-2 pt-1 text-[13px] text-dim">{user.email ?? user.name}</div>
            {hydrated && user.id && <div role="status" className={cn("px-2 text-[12px] text-dim", syncState === "offline" && "text-accent")}>{SYNC_LABEL[syncState]}</div>}
          </div>
        </aside>
      )}

      {/* Main */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3 sm:px-5">
          {!sidebarOpen && (
            <Tip label="Open sidebar" shortcut={["["]}>
              <button onClick={() => set({ sidebarOpen: true })} className="grid size-7 place-items-center rounded-md text-muted hover:bg-hover max-lg:hidden" aria-label="Open sidebar"><PanelLeft className="size-4" /></button>
            </Tip>
          )}
          <h1 className="text-[18px] font-bold">{title}</h1>
          <div className="ml-auto flex items-center gap-1.5">
            <Link href="/app/notes" aria-label="Notes" className="grid size-9 place-items-center rounded-xl text-muted hover:bg-hover lg:hidden"><NotebookPen className="size-5" strokeWidth={1.6} /></Link>
            <Tip label="Keyboard shortcuts" shortcut={["?"]}>
              <button onClick={() => set({ helpOpen: true })} aria-label="Keyboard shortcuts" className="grid size-9 place-items-center rounded-xl text-muted hover:bg-hover hover:text-text max-lg:hidden"><CommandIcon className="size-5" strokeWidth={1.7} /></button>
            </Tip>
            <div className="lg:hidden"><ThemeToggle /></div>
            <Tip label="New task" shortcut={["C"]}>
              <button onClick={() => set({ quickAddOpen: true })} className="flex h-7 items-center gap-1 rounded-md bg-accent px-2.5 text-[14px] font-medium text-accent-fg active:scale-[0.98] max-lg:hidden"><Plus className="size-3.5" /> New</button>
            </Tip>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <main className="min-w-0 flex-1 overflow-y-auto pb-32 lg:pb-8">
            <div className="mx-auto w-full max-w-[860px]">{children}</div>
          </main>
        </div>

        {/* Mobile tab bar */}
        <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
          {tabs("today", "calendar").map((n) => (
            <Link key={n.href} href={n.href} className={cn("flex h-14 flex-col items-center justify-center gap-0.5 text-[12px] text-muted", path === n.href && "text-accent")}>
              <n.icon className="size-5" strokeWidth={1.6} />{n.label}
            </Link>
          ))}
          <button onClick={() => set({ quickAddOpen: true })} aria-label="New task" className="relative">
            <span className="absolute left-1/2 top-[-14px] grid size-12 -translate-x-1/2 place-items-center rounded-full bg-accent text-accent-fg shadow-pop active:scale-95"><Plus className="size-6" /></span>
          </button>
          {tabs("inbox").map((n) => (
            <Link key={n.href} href={n.href} className={cn("flex h-14 flex-col items-center justify-center gap-0.5 text-[12px] text-muted", path === n.href && "text-accent")}>
              <n.icon className="size-5" strokeWidth={1.6} />{n.label}
            </Link>
          ))}
          <button onClick={openHiro} className="flex h-14 flex-col items-center justify-center gap-0.5 text-[12px] text-muted"><MessageCircle className="size-5" strokeWidth={1.6} />{hiro.name}</button>
        </nav>
      </div>

      {/* Right column: task detail takes over from the chat while a task is open */}
      {hydrated && selectedId && <TaskDetail key={selectedId} id={selectedId} />}
      {hydrated && !selectedId && panelOpen && <HiroPanel className="hidden w-[320px] shrink-0 lg:flex xl:w-[360px]" />}
      {hydrated && !selectedId && hiroOpen && <HiroPanel className="fixed inset-0 z-50 border-0 lg:hidden" />}
      {hydrated && !panelOpen && !selectedId && (
        <div className="fixed bottom-5 right-5 z-40 max-lg:hidden">
          <Tip label={`Chat with ${hiro.name}`} shortcut={["]"]} side="left">
            <button onClick={openHiro} aria-label={`Chat with ${hiro.name}`} className="grid size-16 place-items-center rounded-full border border-border-strong bg-surface shadow-pop transition-transform hover:scale-105 active:scale-95">
              <Hiro size={46} avatar={hiro.avatar} mood={mood} />
            </button>
          </Tip>
        </div>
      )}
      <QuickAdd />
      {hydrated && syncState !== "loading" && <Onboarding />}
      <ShortcutsHelp />
    </div>
  );
}

export { ListTodo };
