"use client";

import * as React from "react";
import { Sparkles, Link2, Check } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import type { Task } from "@/lib/types";
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from "@/lib/types";
import { DatePicker } from "./date-picker";
import { DueChip, PriorityIcon, StatusIcon } from "./atoms";
import { Picker } from "@/components/ui/picker";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function TaskRow({ task }: { task: Task }) {
  const s = useStore();
  const project = s.projects.find((p) => p.id === task.projectId);
  const focused = s.focusedId === task.id;
  const selected = s.selectedId === task.id;
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: "nearest" });
  }, [focused]);

  const open = (kind: string) => s.pickerFor === `${kind}:${task.id}`;
  const setOpen = (kind: string) => (o: boolean) => s.set({ pickerFor: o ? `${kind}:${task.id}` : null });

  const checked = task.status === "done";

  return (
    <div
      ref={ref}
      data-task-id={task.id}
      onClick={() => s.set({ selectedId: task.id, focusedId: task.id })}
      className={cn(
        "group mx-3 mb-2 flex cursor-pointer items-start gap-3 rounded-2xl border border-border bg-surface px-3.5 py-3 transition-[border-color,transform] sm:mx-5",
        "hover:border-border-strong active:scale-[0.995]",
        (focused || selected) && "border-accent",
      )}
    >
      <Picker
        open={open("status")}
        onOpenChange={setOpen("status")}
        value={task.status}
        placeholder="Change status…"
        onSelect={(v) => s.setStatus(task.id, v)}
        items={STATUSES.map((st) => ({ value: st, label: STATUS_LABEL[st], icon: <StatusIcon status={st} /> }))}
        trigger={
          <span className="mt-px flex">
            <Tip label={checked ? "Mark as not done" : "Mark done"} hint="Right-click for status" shortcut={["X"]} tipKey="checkbox">
              <button
                role="checkbox"
                aria-checked={checked}
                aria-label={`Done: ${task.title}`}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); s.toggleDone(task.id); }}
                onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); s.set({ pickerFor: `status:${task.id}` }); }}
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-lg border-2 transition-[background-color,transform] active:scale-75",
                  checked ? "border-accent bg-accent text-accent-fg" : "bg-transparent text-transparent hover:text-dim",
                  !checked && (task.priority === 1 ? "border-danger bg-danger/10" : task.priority === 2 ? "border-warn bg-warn/10" : "border-dim"),
                )}
              >
                <Check className="size-4" strokeWidth={3.5} />
              </button>
            </Tip>
          </span>
        }
      />

      <div className="min-w-0 flex-1">
        <div className={cn("break-words text-[16px] leading-6", (checked || task.status === "canceled") && "text-dim line-through")}>{task.title}</div>
        <div className="flex flex-wrap items-center gap-1.5 empty:hidden [&:has(*)]:mt-1.5">
          {task.dueAt && (
            <DatePicker open={open("date")} onOpenChange={setOpen("date")} value={task.dueAt} hasTime={task.hasTime} onChange={(iso, t) => s.updateTask(task.id, { dueAt: iso, hasTime: t })}>
              <span onClick={(e) => e.stopPropagation()}><DueChip task={task} /></span>
            </DatePicker>
          )}
          {task.status === "in_progress" && <span className="flex h-[22px] items-center gap-1 rounded-md bg-warn/15 px-1.5 text-[12px] text-warn"><StatusIcon status="in_progress" className="size-3" />In progress</span>}
          {project && (
            <span className="flex h-[22px] items-center gap-1.5 rounded-md bg-elevated px-1.5 text-[12px] text-muted">
              <span className="size-2 rounded-full" style={{ background: project.color }} />{project.name}
            </span>
          )}
          {task.resources.length > 0 && (
            <Tip label="Linked resources" hint={task.resumeNote || undefined} tipKey="resources">
              <span className="flex h-[22px] items-center gap-1 text-[12px] text-dim"><Link2 className="size-3.5" />{task.resources.length}</span>
            </Tip>
          )}
          {task.hiroFlag && (
            <Tip label="Hiro flagged this" hint={task.hiroFlag} tipKey="hiro-flag">
              <span className="flex h-[22px] items-center gap-1 text-[12px] text-accent"><Sparkles className="size-3.5" />check in</span>
            </Tip>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {!task.dueAt && (
          <DatePicker open={open("date")} onOpenChange={setOpen("date")} value={null} align="end" onChange={(iso, t) => s.updateTask(task.id, { dueAt: iso, hasTime: t })}>
            <span className="opacity-0 focus-within:opacity-100 group-hover:opacity-100 max-sm:hidden"><DueChip task={task} empty /></span>
          </DatePicker>
        )}
        <Picker
          open={open("pri")} onOpenChange={setOpen("pri")} value={task.priority} placeholder="Set priority…" align="end"
          onSelect={(v) => s.updateTask(task.id, { priority: v })}
          items={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p], icon: <PriorityIcon priority={p} />, hint: String(p), keys: String(p) }))}
          trigger={
            <button className={cn("grid size-7 place-items-center rounded-lg hover:bg-elevated", !task.priority && "opacity-0 focus:opacity-100 group-hover:opacity-100")} aria-label={`Priority: ${PRIORITY_LABEL[task.priority]}`}>
              <PriorityIcon priority={task.priority} className="size-4" />
            </button>
          }
        />
      </div>
    </div>
  );
}

export function deleteWithUndo(id: string) {
  const removed = useStore.getState().removeTask(id);
  if (!removed) return;
  toast(`Deleted “${removed.title.slice(0, 40)}”`, {
    action: { label: "Undo", onClick: () => useStore.getState().restoreTask(removed) },
    duration: 5000,
  });
}
