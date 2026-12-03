"use client";

import * as React from "react";
import { ExternalLink, Play, Plus, Trash2, X, Folder, History } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useStore } from "@/lib/store";
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from "@/lib/types";
import { DatePicker } from "./date-picker";
import { DueChip, PriorityIcon, StatusIcon } from "./atoms";
import { Picker } from "@/components/ui/picker";
import { Tip } from "@/components/ui/tooltip";
import { deleteWithUndo } from "./task-row";
import { cn } from "@/lib/utils";

const chip = "flex h-7 items-center gap-1.5 rounded-md border border-border px-2 text-[14px] text-muted hover:bg-hover hover:text-text";

export function TaskDetail({ id }: { id: string }) {
  const task = useStore((s) => s.tasks.find((t) => t.id === id));
  const projects = useStore((s) => s.projects);
  const s = useStore();
  const [link, setLink] = React.useState("");

  if (!task) return null;
  const project = projects.find((p) => p.id === task.projectId);
  const close = () => s.set({ selectedId: null });
  const upd = (patch: Parameters<typeof s.updateTask>[1]) => s.updateTask(id, patch);
  const hasLinks = task.resources.length > 0;

  return (
    <aside
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface lg:static lg:z-auto lg:w-[360px] lg:shrink-0 lg:border-l lg:border-border lg:animate-[slide-in_140ms_ease-out] xl:w-[420px]"
      aria-label="Task details"
    >
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-4">
        <span className="font-mono text-[13px] text-dim">TYD-{task.id.slice(0, 4).toUpperCase()}</span>
        <div className="ml-auto flex items-center gap-1">
          <Tip label="Delete" shortcut={["⌫"]}><button onClick={() => deleteWithUndo(id)} className="grid size-7 place-items-center rounded-md text-muted hover:bg-hover hover:text-danger" aria-label="Delete task"><Trash2 className="size-4" /></button></Tip>
          <Tip label="Close" shortcut={["Esc"]}><button onClick={close} className="grid size-7 place-items-center rounded-md text-muted hover:bg-hover" aria-label="Close"><X className="size-4" /></button></Tip>
        </div>
      </div>

      <div className="space-y-4 p-4">
        <textarea
          value={task.title}
          onChange={(e) => upd({ title: e.target.value })}
          rows={1}
          className="field-sizing-content w-full resize-none bg-transparent text-[18px] font-semibold leading-snug tracking-tight outline-none"
          aria-label="Title"
        />

        <div className="flex flex-wrap gap-1.5">
          <Picker value={task.status} onSelect={(v) => s.setStatus(id, v)} placeholder="Change status…"
            items={STATUSES.map((st) => ({ value: st, label: STATUS_LABEL[st], icon: <StatusIcon status={st} /> }))}
            trigger={<button className={chip}><StatusIcon status={task.status} />{STATUS_LABEL[task.status]}</button>} />
          <Picker value={task.priority} onSelect={(v) => upd({ priority: v })} placeholder="Set priority…"
            items={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p], icon: <PriorityIcon priority={p} />, hint: String(p), keys: String(p) }))}
            trigger={<button className={chip}><PriorityIcon priority={task.priority} />{PRIORITY_LABEL[task.priority]}</button>} />
          <Picker value={task.projectId ?? "none"} onSelect={(v) => upd({ projectId: v === "none" ? null : String(v) })} placeholder="Move to project…"
            items={[{ value: "none", label: "No project", icon: <Folder className="size-3.5 text-dim" /> }, ...projects.map((p) => ({ value: p.id, label: p.name, icon: <span className="size-2.5 rounded-full" style={{ background: p.color }} /> }))]}
            trigger={<button className={chip}>{project ? <span className="size-2 rounded-full" style={{ background: project.color }} /> : <Folder className="size-3.5" />}{project?.name ?? "Project"}</button>} />
          <DatePicker value={task.dueAt} hasTime={task.hasTime} onChange={(iso, t) => upd({ dueAt: iso, hasTime: t })}>
            <span><DueChip task={task} empty className="h-7 px-2 text-[14px]" /></span>
          </DatePicker>
        </div>

        {/* CONTINUE WHERE YOU LEFT OFF */}
        <section className="overflow-hidden rounded-lg border border-border-strong bg-elevated/50">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <History className="size-3.5 text-accent" />
            <h2 className="text-[14px] font-medium">Continue where you left off</h2>
            {task.lastWorkedAt && (
              <Tip label="Last worked on" hint={new Date(task.lastWorkedAt).toLocaleString()} tipKey="lastworked">
                <span className="ml-auto font-mono text-[13px] text-dim">{formatDistanceToNow(new Date(task.lastWorkedAt), { addSuffix: true })}</span>
              </Tip>
            )}
          </div>
          <div className="space-y-2.5 p-3">
            {task.resources.map((r) => (
              <div key={r.id} className="group/r flex items-center gap-2 rounded-md border border-border bg-surface px-2 py-1.5 text-[14px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://www.google.com/s2/favicons?sz=32&domain_url=${encodeURIComponent(r.url)}`} alt="" className="size-4 rounded-sm" />
                <a href={r.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate hover:underline" onClick={() => upd({ lastWorkedAt: new Date().toISOString() })}>{r.title}</a>
                <ExternalLink className="size-3 text-dim" />
                <Tip label="Remove link"><button onClick={() => s.removeResource(id, r.id)} className="grid size-5 place-items-center rounded text-dim opacity-0 hover:text-danger group-hover/r:opacity-100 max-sm:opacity-100" aria-label="Remove link"><X className="size-3" /></button></Tip>
              </div>
            ))}
            <form onSubmit={(e) => { e.preventDefault(); s.addResource(id, link); setLink(""); }} className="flex gap-1.5">
              <input
                value={link} onChange={(e) => setLink(e.target.value)}
                onPaste={(e) => { const t = e.clipboardData.getData("text"); if (/^https?:\/\//.test(t.trim())) { e.preventDefault(); s.addResource(id, t); } }}
                placeholder="Paste a link — doc, Figma, GitHub…"
                className="h-7 min-w-0 flex-1 rounded-md border border-border bg-transparent px-2 text-[14px] outline-none placeholder:text-dim focus:border-accent"
              />
              <button className="grid h-7 w-7 place-items-center rounded-md border border-border text-muted hover:bg-hover" aria-label="Add link"><Plus className="size-3.5" /></button>
            </form>
            <label className="block">
              <span className="mb-1 block font-mono text-[12px] uppercase tracking-wider text-dim">Where I stopped</span>
              <input value={task.resumeNote} onChange={(e) => upd({ resumeNote: e.target.value })} placeholder="One line so future-you can jump back in" className="h-8 w-full rounded-md border border-border bg-surface px-2 text-[15px] outline-none placeholder:text-dim focus:border-accent" />
            </label>
            <label className="block">
              <span className="mb-1 block font-mono text-[12px] uppercase tracking-wider text-dim">Next step</span>
              <input value={task.nextStep} onChange={(e) => upd({ nextStep: e.target.value })} placeholder="The very next thing to do" className="h-8 w-full rounded-md border border-border bg-surface px-2 text-[15px] outline-none placeholder:text-dim focus:border-accent" />
            </label>
            <Tip label={hasLinks ? `Opens “${task.resources[0].title}” and sets In progress` : "Sets In progress and logs the time"} tipKey="continue-btn">
              <button onClick={() => s.continueTask(id)} className={cn("flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-accent text-[15px] font-medium text-accent-fg active:scale-[0.99]")}>
                <Play className="size-3.5 fill-current" /> Continue
              </button>
            </Tip>
          </div>
        </section>

        <label className="block">
          <span className="mb-1 block font-mono text-[12px] uppercase tracking-wider text-dim">Description</span>
          <textarea value={task.description} onChange={(e) => upd({ description: e.target.value })} placeholder="Add details…" rows={3} className="field-sizing-content min-h-16 w-full resize-none rounded-md border border-transparent bg-transparent p-1.5 text-[15px] outline-none placeholder:text-dim hover:border-border focus:border-accent" />
        </label>

        <div className="space-y-0.5 border-t border-border pt-3 font-mono text-[13px] text-dim">
          <div>Created {formatDistanceToNow(new Date(task.createdAt), { addSuffix: true })} · by {task.createdBy}</div>
          {task.completedAt && <div>Completed {formatDistanceToNow(new Date(task.completedAt), { addSuffix: true })}</div>}
        </div>
      </div>
    </aside>
  );
}
