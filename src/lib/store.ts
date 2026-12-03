"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { addDays, setHours, startOfDay } from "date-fns";
import type { Note } from "./notes";
import type { HiroSettings, Priority, Project, Resource, Status, Task } from "./types";
import { DEFAULT_AVATAR, type HiroMood } from "@/components/hiro/hiro";

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();

export function newTask(p: Partial<Task> & { title: string }): Task {
  const t = now();
  return {
    id: uid(), description: "", status: "todo", priority: 0, projectId: null, dueAt: null, hasTime: false,
    createdAt: t, updatedAt: t, completedAt: null, lastWorkedAt: null, resumeNote: "", nextStep: "",
    resources: [], subtasks: [], createdBy: "user", hiroFlag: null, ...p,
  };
}

const PROJECT_COLORS = ["#6e6af0", "#4cb782", "#f2c94c", "#eb5757", "#38c5ff", "#ff7ab8"];

export type ChatMsg = { id: string; from: "me" | "hiro"; text: string; done?: string[]; thumbs?: string[]; files?: string[]; noteId?: string; fix?: { taskId: string; other: string; label: string } };

let moodTimer: ReturnType<typeof setTimeout> | undefined;

type State = {
  tasks: Task[];
  projects: Project[];
  hiro: HiroSettings;
  seeded: boolean;
  /** whose things these are, and what the account has already been told (see sync.ts) */
  sync: { owner: string | null; cursor: string | null; seen: Record<string, string> };
  /** not persisted */
  syncState: "loading" | "saving" | "saved" | "offline";
  /** the walkthrough was finished or skipped */
  onboarded: boolean;
  chat: ChatMsg[];
  panelOpen: boolean;
  /** agent: Hiro can change tasks. ask: answers only, never touches anything */
  chatMode: "agent" | "ask";
  notes: Note[];
  noteId: string | null;
  helpOpen: boolean;
  addNote: (init?: Partial<Pick<Note, "title" | "blocks" | "files">>) => string;
  updateNote: (id: string, patch: Partial<Note>) => void;
  removeNote: (id: string) => void;
  /** calendar id → visible, only where it differs from Google's own tick */
  calShown: Record<string, boolean>;
  mood: HiroMood;
  /** waiting for Hiro's reply (not persisted) */
  pending: boolean;
  say: (m: Omit<ChatMsg, "id">) => void;
  react: (m: HiroMood, ms?: number) => void;
  // ui (not persisted)
  quickAddOpen: boolean;
  selectedId: string | null;
  focusedId: string | null;
  pickerFor: string | null;
  sidebarOpen: boolean;
  hiroOpen: boolean;
  // actions
  addTask: (p: Partial<Task> & { title: string }) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  setStatus: (id: string, s: Status) => void;
  toggleDone: (id: string) => void;
  removeTask: (id: string) => Task | undefined;
  restoreTask: (t: Task) => void;
  continueTask: (id: string) => void;
  addResource: (id: string, url: string) => void;
  removeResource: (id: string, rid: string) => void;
  addProject: (name: string) => Project;
  setHiro: (patch: Partial<HiroSettings>) => void;
  set: (p: Partial<State>) => void;
};

function seed(): { tasks: Task[]; projects: Project[] } {
  const today = startOfDay(new Date());
  const projects: Project[] = [
    { id: "p-life", name: "Life", color: PROJECT_COLORS[1] },
    { id: "p-work", name: "Work", color: PROJECT_COLORS[0] },
  ];
  const tasks: Task[] = [
    newTask({ title: "Say hi to Hiro — press / and type “add call mom tomorrow 5pm”", createdBy: "hiro", priority: 3 }),
    newTask({ title: "Try the quick add: press C", dueAt: today.toISOString() }),
    newTask({
      title: "Plan the week", status: "in_progress", projectId: "p-work", priority: 2,
      dueAt: setHours(addDays(today, 1), 10).toISOString(), hasTime: true,
      resumeNote: "Drafted Monday and Tuesday, still need Thursday.", nextStep: "Block focus time on Thursday",
      lastWorkedAt: addDays(new Date(), -4).toISOString(),
      hiroFlag: "You started this 4 days ago — still on it?",
      resources: [{ id: uid(), url: "https://docs.google.com/document/d/example", title: "Weekly plan · Google Docs" }],
    }),
    newTask({ title: "Book dentist", projectId: "p-life", dueAt: addDays(today, 3).toISOString() }),
    newTask({ title: "Renew passport", projectId: "p-life" }),
  ];
  return { tasks, projects };
}

const SAMPLE_TITLES = new Set(seed().tasks.map((t) => t.title));
/** One of the example to-dos a new device starts with, never edited. */
export const isUntouchedSample = (t: Task) => SAMPLE_TITLES.has(t.title) && t.createdAt === t.updatedAt;

const DEFAULT_HIRO: HiroSettings = {
  name: "Hiro", avatar: DEFAULT_AVATAR, tone: "friendly", autonomy: "do_tell",
  staleDays: 3, briefingTime: "08:30", customPrompt: "",
};

/** What a device holds before it has met any account. */
export const freshData = () => ({
  ...seed(),
  sync: { owner: null, cursor: null, seen: {} } as State["sync"],
  onboarded: false,
  chat: [] as ChatMsg[],
  chatMode: "agent" as const,
  notes: [] as Note[],
  noteId: null,
  selectedId: null,
  focusedId: null,
  calShown: {} as Record<string, boolean>,
  hiro: DEFAULT_HIRO,
});

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...freshData(),
      seeded: true,
      syncState: "loading",
      panelOpen: true,
      helpOpen: false,
      addNote: (init) => {
        const t = now();
        const n: Note = { id: uid(), title: "", blocks: [{ id: uid(), type: "p", text: "" }], createdAt: t, updatedAt: t, ...init };
        set((s) => ({ notes: [n, ...s.notes], noteId: n.id }));
        return n.id;
      },
      updateNote: (id, patch) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now() } : n)) })),
      removeNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id), noteId: s.noteId === id ? null : s.noteId })),
      mood: "idle",
      pending: false,
      say: (m) => set((s) => ({ chat: [...s.chat, { ...m, id: uid() }].slice(-60) })),
      react: (mood, ms = 1800) => {
        clearTimeout(moodTimer);
        set({ mood });
        if (ms) moodTimer = setTimeout(() => set({ mood: "idle" }), ms);
      },
      quickAddOpen: false, pickerFor: null, sidebarOpen: true, hiroOpen: false,

      addTask: (p) => {
        const t = newTask(p);
        set((s) => ({ tasks: [t, ...s.tasks] }));
        get().react(p.priority === 1 ? "surprised" : "success");
        return t;
      },
      updateTask: (id, patch) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now() } : t)) })),
      setStatus: (id, status) => {
        if (status === "done") get().react("love");
        get().updateTask(id, {
          status,
          completedAt: status === "done" ? now() : null,
          lastWorkedAt: status === "in_progress" ? now() : undefined,
          hiroFlag: null,
        });
      },
      toggleDone: (id) => {
        const t = get().tasks.find((x) => x.id === id);
        if (t) get().setStatus(id, t.status === "done" ? "todo" : "done");
      },
      removeTask: (id) => {
        const t = get().tasks.find((x) => x.id === id);
        set((s) => ({ tasks: s.tasks.filter((x) => x.id !== id), selectedId: s.selectedId === id ? null : s.selectedId }));
        if (t) get().react("surprised");
        return t;
      },
      restoreTask: (t) => set((s) => ({ tasks: [t, ...s.tasks] })),
      continueTask: (id) => {
        const t = get().tasks.find((x) => x.id === id);
        if (!t) return;
        get().updateTask(id, {
          status: t.status === "done" ? t.status : "in_progress",
          lastWorkedAt: now(),
          hiroFlag: null,
        });
        const first = t.resources[0];
        if (first) window.open(first.url, "_blank", "noopener");
      },
      addResource: (id, url) => {
        let u = url.trim();
        if (!u) return;
        if (!/^https?:\/\//i.test(u)) u = "https://" + u;
        let title = u;
        try {
          const x = new URL(u);
          const host = x.hostname.replace(/^www\./, "");
          const kind = host.includes("docs.google") ? "Google Docs" : host.includes("figma") ? "Figma" : host.includes("github") ? "GitHub" : host.includes("notion") ? "Notion" : host;
          title = `${x.pathname.split("/").filter(Boolean).pop() ?? host} · ${kind}`;
        } catch {}
        const r: Resource = { id: uid(), url: u, title };
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, resources: [...t.resources, r], updatedAt: now() } : t)) }));
      },
      removeResource: (id, rid) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, resources: t.resources.filter((r) => r.id !== rid) } : t)) })),
      addProject: (name) => {
        const p: Project = { id: uid(), name, color: PROJECT_COLORS[get().projects.length % PROJECT_COLORS.length] };
        set((s) => ({ projects: [...s.projects, p] }));
        return p;
      },
      setHiro: (patch) => set((s) => ({ hiro: { ...s.hiro, ...patch } })),
      set: (p) => set(p),
    }),
    {
      name: "tyd.store.v1",
      version: 1,
      // v1: "backlog" was removed; those tasks become ordinary to-dos
      migrate: (saved) => {
        const s = saved as { tasks?: { status: string }[] };
        s.tasks?.forEach((t) => { if (t.status === "backlog") t.status = "todo"; });
        return s as never;
      },
      partialize: (s) => ({ tasks: s.tasks, projects: s.projects, hiro: s.hiro, seeded: s.seeded, sync: s.sync, onboarded: s.onboarded, chat: s.chat, panelOpen: s.panelOpen, calShown: s.calShown, notes: s.notes, chatMode: s.chatMode }),
    },
  ),
);

export type { Priority };
