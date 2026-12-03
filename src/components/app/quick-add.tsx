"use client";

import * as React from "react";
import { Dialog } from "radix-ui";
import { Folder } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { parseQuickAdd } from "@/lib/parse";
import { DatePicker } from "./date-picker";
import { DueChip, PriorityIcon } from "./atoms";
import { Picker } from "@/components/ui/picker";
import { Kbd, Tip } from "@/components/ui/tooltip";
import { PRIORITIES, PRIORITY_LABEL, type Priority } from "@/lib/types";
import { cn } from "@/lib/utils";

export function QuickAdd({ defaults }: { defaults?: { projectId?: string | null; dueToday?: boolean } }) {
  const open = useStore((s) => s.quickAddOpen);
  const set = useStore((s) => s.set);
  const projects = useStore((s) => s.projects);
  const addTask = useStore((s) => s.addTask);

  const [text, setText] = React.useState("");
  const [manual, setManual] = React.useState<{ dueAt?: string | null; hasTime?: boolean; priority?: Priority; projectId?: string | null }>({});
  const [more, setMore] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const parsed = React.useMemo(() => parseQuickAdd(text, projects), [text, projects]);
  const dueAt = "dueAt" in manual ? manual.dueAt ?? null : parsed.dueAt;
  const hasTime = "dueAt" in manual ? !!manual.hasTime : parsed.hasTime;
  const priority = manual.priority ?? parsed.priority ?? 0;
  const projectId = manual.projectId !== undefined ? manual.projectId : parsed.projectId ?? defaults?.projectId ?? null;
  const project = projects.find((p) => p.id === projectId);

  const reset = () => { setText(""); setManual({}); };

  const submit = (opts: { keepOpen?: boolean; openAfter?: boolean } = {}) => {
    const title = (parsed.title || text).trim();
    if (!title) return;
    const t = addTask({ title, dueAt, hasTime, priority, projectId });
    reset();
    if (!(opts.keepOpen || more)) set({ quickAddOpen: false });
    if (opts.openAfter) set({ selectedId: t.id });
    toast(`Added “${title.length > 40 ? title.slice(0, 40) + "…" : title}”`, {
      action: { label: "Open", onClick: () => set({ selectedId: t.id }) },
      duration: 2500,
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { set({ quickAddOpen: o }); if (!o) reset(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/40 data-[state=open]:animate-[fade_80ms_ease-out]" />
        <Dialog.Content
          onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus(); }}
          className="fixed left-1/2 top-[14vh] z-[81] w-[min(640px,calc(100vw-24px))] -translate-x-1/2 overflow-hidden rounded-xl border border-border-strong bg-surface shadow-pop data-[state=open]:animate-[pop_110ms_ease-out] max-sm:top-[8vh]"
        >
          <Dialog.Title className="sr-only">New task</Dialog.Title>
          <Dialog.Description className="sr-only">Type a task. Dates, priority and project are parsed from the text.</Dialog.Description>
          <div className="px-4 pt-4">
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit({ keepOpen: e.shiftKey, openAfter: e.metaKey || e.ctrlKey });
                }
              }}
              placeholder="Task title — try “call mom tomorrow 5pm !high #life”"
              className="w-full bg-transparent text-[17px] font-medium tracking-tight outline-none placeholder:text-dim"
              autoComplete="off"
              enterKeyHint="done"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 px-4 pb-3 pt-3">
            <DatePicker
              value={dueAt}
              hasTime={hasTime}
              onChange={(iso, t) => setManual((m) => ({ ...m, dueAt: iso, hasTime: t }))}
            >
              <span><DueChip task={{ dueAt, hasTime }} empty /></span>
            </DatePicker>

            <Picker
              value={priority}
              onSelect={(v) => setManual((m) => ({ ...m, priority: v as Priority }))}
              placeholder="Set priority…"
              items={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p], icon: <PriorityIcon priority={p} />, hint: String(p === 0 ? "0" : p), keys: String(p) }))}
              trigger={
                <button type="button" className="flex h-[22px] items-center gap-1 rounded-md border border-border px-1.5 text-[13px] text-muted hover:bg-hover">
                  <PriorityIcon priority={priority} /> {priority === 0 ? "Priority" : PRIORITY_LABEL[priority]}
                </button>
              }
            />

            <Picker
              value={projectId ?? "none"}
              onSelect={(v) => setManual((m) => ({ ...m, projectId: v === "none" ? null : String(v) }))}
              placeholder="Move to project…"
              items={[
                { value: "none", label: "No project", icon: <Folder className="size-3.5 text-dim" /> },
                ...projects.map((p) => ({ value: p.id, label: p.name, icon: <span className="size-2.5 rounded-full" style={{ background: p.color }} /> })),
              ]}
              trigger={
                <button type="button" className="flex h-[22px] items-center gap-1.5 rounded-md border border-border px-1.5 text-[13px] text-muted hover:bg-hover">
                  {project ? <span className="size-2 rounded-full" style={{ background: project.color }} /> : <Folder className="size-3" />}
                  {project ? project.name : "Project"}
                </button>
              }
            />
          </div>

          <div className="flex items-center justify-between border-t border-border bg-elevated/50 px-4 py-2.5">
            <Tip label="Keep this open to add another" shortcut={["⇧", "↵"]} tipKey="create-more">
              <label className="flex cursor-pointer items-center gap-2 text-[14px] text-muted">
                <input type="checkbox" checked={more} onChange={(e) => setMore(e.target.checked)} className="size-3.5 accent-[var(--accent)]" />
                Create more
              </label>
            </Tip>
            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1 text-[13px] text-dim sm:flex"><Kbd>⌘</Kbd><Kbd>↵</Kbd> open</span>
              <button
                type="button"
                onClick={() => submit()}
                disabled={!text.trim()}
                className={cn("h-7 rounded-md bg-accent px-3 text-[14px] font-medium text-accent-fg transition-opacity", !text.trim() && "opacity-40")}
              >
                Add task <Kbd className="ml-1 border-white/30 bg-white/10 text-white/80">↵</Kbd>
              </button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
