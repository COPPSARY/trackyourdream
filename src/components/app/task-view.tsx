"use client";

import * as React from "react";
import { ChevronDown, Plus, Sparkles, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useHydrated, StatusIcon } from "./atoms";
import { TaskRow } from "./task-row";
import { Tip } from "@/components/ui/tooltip";
import { dayBucket } from "@/lib/dates";
import { parseQuickAdd } from "@/lib/parse";
import { STATUS_LABEL, STATUSES, type Task } from "@/lib/types";
import { Hiro } from "@/components/hiro/hiro";
import { endOfDay, format } from "date-fns";
import { cn } from "@/lib/utils";

export type ViewId = "inbox" | "today" | "upcoming" | "all" | { project: string };

const open = (t: Task) => t.status !== "done" && t.status !== "canceled";

export function useVisibleTasks(view: ViewId): { groups: { key: string; title: string; icon?: React.ReactNode; tasks: Task[]; collapsed?: boolean }[]; flat: Task[] } {
  const tasks = useStore((s) => s.tasks);
  return React.useMemo(() => {
    const eod = endOfDay(new Date()).getTime();
    const byDue = (a: Task, b: Task) => (a.dueAt ? new Date(a.dueAt).getTime() : Infinity) - (b.dueAt ? new Date(b.dueAt).getTime() : Infinity) || a.priority - b.priority || 0;
    let groups: { key: string; title: string; icon?: React.ReactNode; tasks: Task[]; collapsed?: boolean }[] = [];
    if (view === "inbox") {
      groups = [{ key: "inbox", title: "", tasks: tasks.filter((t) => open(t) && !t.dueAt && !t.projectId) }];
    } else if (view === "today") {
      const od = tasks.filter((t) => open(t) && t.dueAt && new Date(t.dueAt).getTime() <= eod).sort(byDue);
      const overdue = od.filter((t) => dayBucket(t.dueAt) === "Overdue");
      const today = od.filter((t) => dayBucket(t.dueAt) === "Today");
      groups = [
        { key: "overdue", title: "Overdue", tasks: overdue },
        { key: "today", title: "Today", tasks: today },
        { key: "doing", title: "In progress", tasks: tasks.filter((t) => t.status === "in_progress" && !od.includes(t)) },
        { key: "done-today", title: "Done", tasks: tasks.filter((t) => t.status === "done" && t.completedAt && new Date(t.completedAt).toDateString() === new Date().toDateString()) },
      ];
    } else if (view === "upcoming") {
      const up = tasks.filter((t) => open(t) && t.dueAt && new Date(t.dueAt).getTime() > eod).sort(byDue);
      const m = new Map<string, Task[]>();
      up.forEach((t) => { const k = dayBucket(t.dueAt); m.set(k, [...(m.get(k) ?? []), t]); });
      groups = [...m].map(([k, ts]) => ({ key: k, title: k, tasks: ts }));
    } else {
      const list = typeof view === "object" ? tasks.filter((t) => t.projectId === view.project) : tasks;
      groups = STATUSES.map((st) => ({
        key: st, title: STATUS_LABEL[st], icon: <StatusIcon status={st} />,
        tasks: list.filter((t) => t.status === st).sort(byDue),
        collapsed: st === "done" || st === "canceled",
      }));
    }
    groups = groups.filter((g) => g.tasks.length);
    return { groups, flat: groups.flatMap((g) => g.tasks) };
  }, [tasks, view]);
}

export const FlatContext = React.createContext<Task[]>([]);

function AddBar({ view }: { view: ViewId }) {
  const [text, setText] = React.useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = useStore.getState();
    const p = parseQuickAdd(text, s.projects);
    if (!p.title) return;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    s.addTask({
      title: p.title, priority: p.priority ?? 0, hasTime: p.hasTime,
      dueAt: p.dueAt ?? (view === "today" ? today.toISOString() : view === "upcoming" ? new Date(today.getTime() + 864e5).toISOString() : null),
      projectId: p.projectId ?? (typeof view === "object" ? view.project : null),
    });
    setText("");
  };
  return (
    <form onSubmit={submit} className="mx-3 mb-4 flex items-center gap-3 rounded-2xl border-2 border-dashed border-border-strong bg-surface px-3.5 py-2.5 focus-within:border-solid focus-within:border-accent sm:mx-5">
      <Plus className="size-6 shrink-0 text-accent" strokeWidth={2.5} />
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a to-do…  e.g. “gym tomorrow 7am”" aria-label="Add a to-do" autoComplete="off" enterKeyHint="done" className="h-8 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-dim" />
      {text.trim() && <button className="h-8 rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg">Add</button>}
    </form>
  );
}

function TodayHeader() {
  const tasks = useStore((s) => s.tasks);
  const now = new Date();
  const eod = endOfDay(now).getTime();
  const done = tasks.filter((t) => t.status === "done" && t.completedAt && new Date(t.completedAt).toDateString() === now.toDateString()).length;
  const left = tasks.filter((t) => open(t) && t.dueAt && new Date(t.dueAt).getTime() <= eod).length;
  const total = done + left;
  return (
    <div className="px-3 pb-4 pt-6 sm:px-5">
      <h2 className="text-[28px] font-bold leading-tight tracking-tight">{format(now, "EEEE, MMMM d")}</h2>
      <p className="mt-1 text-[15px] text-muted">{total === 0 ? "Nothing planned yet." : left === 0 ? "All done for today!" : `${left} to do · ${done} done`}</p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-elevated" role="progressbar" aria-valuenow={done} aria-valuemax={total}>
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

function Group({ g }: { g: ReturnType<typeof useVisibleTasks>["groups"][number] }) {
  const [collapsed, setCollapsed] = React.useState(!!g.collapsed);
  return (
    <section>
      {g.title && (
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="flex h-10 w-full items-center gap-2 px-4 text-left text-[15px] font-bold sm:px-6"
        >
          <ChevronDown className={cn("size-3.5 text-dim transition-transform", collapsed && "-rotate-90")} />
          {g.icon}
          <span>{g.title}</span>
          <span className="font-mono text-[13px] text-dim">{g.tasks.length}</span>
        </button>
      )}
      {!collapsed && g.tasks.map((t) => <TaskRow key={t.id} task={t} />)}
    </section>
  );
}

const EMPTY: Record<string, { title: string; body: string }> = {
  inbox: { title: "Inbox zero", body: "Nothing unsorted. Press C to capture, or tell Hiro." },
  today: { title: "Clear day", body: "Nothing due today. Enjoy it, or pull something in." },
  upcoming: { title: "Nothing coming up", body: "Give a task a date and it will show up here." },
  all: { title: "No tasks yet", body: "Press C to add your first one." },
};

export function TaskView({ view }: { view: ViewId }) {
  const hydrated = useHydrated();
  const { groups, flat } = useVisibleTasks(view);
  const hiro = useStore((s) => s.hiro);
  const tasks = useStore((s) => s.tasks);
  const set = useStore((s) => s.set);
  const flagged = view === "inbox" ? tasks.filter((t) => t.hiroFlag && open(t)) : [];

  // expose visible order for J/K navigation
  React.useEffect(() => {
    (window as unknown as { __tydFlat?: string[] }).__tydFlat = flat.map((t) => t.id);
  }, [flat]);

  if (!hydrated) return null;
  const key = typeof view === "string" ? view : "all";

  return (
    <div>
      {view === "today" ? <TodayHeader /> : <div className="h-5" />}
      <AddBar view={view} />
      {flagged.length > 0 && (
        <div className="mx-3 mb-3 rounded-2xl bg-accent-soft px-4 py-3 sm:mx-5">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-medium text-accent"><Sparkles className="size-3.5" /> {hiro.name} suggests</div>
          {flagged.map((t) => (
            <div key={t.id} className="flex items-center gap-2 py-1 text-[15px]">
              <Hiro size={20} avatar={hiro.avatar} animate={false} />
              <span className="min-w-0 flex-1 truncate"><b className="font-medium">{t.title}</b> <span className="text-muted">— {t.hiroFlag}</span></span>
              <button className="h-6 rounded-md bg-accent px-2 text-[14px] text-accent-fg" onClick={() => useStore.getState().continueTask(t.id)}>Continue</button>
              <Tip label="Dismiss"><button className="grid size-6 place-items-center rounded-md text-muted hover:bg-hover" onClick={() => useStore.getState().updateTask(t.id, { hiroFlag: null })}><X className="size-3.5" /></button></Tip>
            </div>
          ))}
        </div>
      )}
      {groups.length === 0 ? (
        <div className="grid place-items-center px-6 py-14 text-center">
          <Hiro size={96} avatar={hiro.avatar} mood="success" />
          <p className="mt-4 text-[16px] font-medium">{EMPTY[key].title}</p>
          <p className="mt-1 max-w-[30ch] text-[15px] text-muted">{EMPTY[key].body}</p>
          <button onClick={() => set({ quickAddOpen: true })} className="mt-4 flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[15px] font-medium text-accent-fg"><Plus className="size-3.5" /> New task</button>
        </div>
      ) : (
        groups.map((g) => <Group key={g.key} g={g} />)
      )}
    </div>
  );
}
