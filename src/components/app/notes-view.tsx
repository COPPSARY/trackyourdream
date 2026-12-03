"use client";

import * as React from "react";
import { ChevronLeft, FileText, Paperclip, Plus, Sparkles, Trash2, Users, X } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { modelDate } from "@/lib/dates";
import { noteToText, type Note, type NoteAnalysis, type NoteFile } from "@/lib/notes";
import { downloadFile, removeFiles } from "@/lib/files";
import { Hiro } from "@/components/hiro/hiro";
import { NoteEditor } from "./note-editor";
import { ConfirmDelete } from "./confirm-delete";
import { useHydrated } from "./atoms";
import { cn } from "@/lib/utils";

async function callHiro(body: object) {
  const res = await fetch("/api/hiro/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, now: new Date().toString() }) });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error);
  return j;
}

/** "I'm done" → Hiro reads, asks what this was, and only saves what you confirm. */
function HiroReview({ note }: { note: Note }) {
  const hiro = useStore((s) => s.hiro);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<NoteAnalysis | null>(null);
  const [kind, setKind] = React.useState<NoteAnalysis["kind"]>("notes");
  const [picked, setPicked] = React.useState<Set<number>>(new Set());
  const [saved, setSaved] = React.useState(false);
  const [question, setQuestion] = React.useState("");
  const [answers, setAnswers] = React.useState<{ q: string; a: string }[]>([]);
  const empty = !note.title.trim() && !note.blocks.some((b) => b.text.trim());

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    useStore.getState().react("thinking", 0);
    try {
      await fn();
      useStore.getState().react("success");
    } catch {
      toast.error(`${hiro.name} couldn't read that just now. Your note is safe.`);
      useStore.getState().react("error");
    }
    setBusy(false);
  };

  const analyze = () => run(async () => {
    const r: NoteAnalysis = await callHiro({ mode: "analyze", note: noteToText(note) });
    setResult(r);
    setKind(r.kind);
    setSaved(false);
    // pre-tick only the user's own items
    setPicked(new Set(r.tasks.flatMap((t, i) => (t.owner ? [] : [i]))));
  });

  const ask = (q: string) => {
    if (!q.trim() || busy) return;
    setQuestion("");
    run(async () => {
      const r = await callHiro({ mode: "ask", note: noteToText(note), question: q });
      setAnswers((a) => [...a, { q, a: r.reply }]);
    });
  };

  const save = () => {
    if (!result) return;
    const s = useStore.getState();
    for (const i of picked) {
      const t = result.tasks[i];
      const due = modelDate(t.due);
      s.addTask({ title: t.title, dueAt: due ? due.toISOString() : null, hasTime: !!due && t.has_time, priority: t.priority as 0, createdBy: "hiro", description: `From note: ${note.title || "Untitled"}` });
    }
    setSaved(true);
    toast(`Saved ${picked.size} to your tasks`);
  };

  const ideas = kind === "meeting" ? ["Write a follow-up message", "What's still unclear?"] : ["Summarize this", "What should I do next?", "Make it clearer"];

  return (
    <section aria-label={`${hiro.name} review`} className="mt-8 rounded-2xl border border-border-strong bg-surface p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Hiro size={44} avatar={hiro.avatar} mood={busy ? "thinking" : result ? "success" : "idle"} />
        <p className="min-w-[160px] flex-1 text-[15px]">{busy ? "Reading your note…" : result ? (kind === "meeting" ? "This looks like a meeting. Did I get it right?" : "This looks like notes. Want help with them?") : "Done writing? I'll read it and ask before saving anything."}</p>
        <button onClick={analyze} disabled={busy || empty} className="flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg disabled:opacity-40"><Sparkles className="size-4" />{result ? "Read again" : "I'm done"}</button>
      </div>

      {result && (
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <div className="inline-flex rounded-xl border border-border bg-elevated/60 p-0.5" role="radiogroup" aria-label="What is this?">
            {([["meeting", "It's a meeting", Users], ["notes", "Just notes", FileText]] as const).map(([k, label, Icon]) => (
              <button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)} className={cn("flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] text-muted", kind === k && "bg-surface font-bold text-text shadow-sm")}><Icon className="size-3.5" />{label}</button>
            ))}
          </div>
          {result.summary && <p className="text-[15px] leading-6">{result.summary}</p>}
          {kind === "meeting" && result.decisions.length > 0 && (
            <div><h4 className="text-[13px] font-bold text-muted">Decisions</h4><ul className="list-disc pl-5 text-[14px]">{result.decisions.map((d, i) => <li key={i}>{d}</li>)}</ul></div>
          )}
          {result.tasks.length > 0 ? (
            <div>
              <h4 className="mb-1 text-[13px] font-bold text-muted">{kind === "meeting" ? "Action items" : "Possible to-dos"}</h4>
              {result.tasks.map((t, i) => (
                <label key={i} className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2 py-1.5 hover:bg-hover">
                  <input type="checkbox" disabled={saved} checked={picked.has(i)} onChange={() => setPicked((p) => { const n = new Set(p); if (!n.delete(i)) n.add(i); return n; })} className="mt-1 size-4 accent-[var(--accent)]" />
                  <span className="text-[15px]">{t.title}<span className="ml-2 text-[13px] text-muted">{[modelDate(t.due) ? modelDate(t.due)!.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : null, t.owner ? `for ${t.owner}` : null].filter(Boolean).join(" · ")}</span></span>
                </label>
              ))}
              <button onClick={save} disabled={saved || picked.size === 0} className="mt-2 h-10 rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg disabled:opacity-40">{saved ? "Saved to your tasks ✓" : `Save ${picked.size} to my tasks`}</button>
            </div>
          ) : <p className="text-[14px] text-muted">I didn&apos;t find any action items.</p>}
        </div>
      )}

      <div className="mt-4 space-y-3 border-t border-border pt-3">
        {answers.map((x, i) => (
          <div key={i}><p className="text-[13px] font-bold text-muted">{x.q}</p><p className="mt-1 whitespace-pre-wrap rounded-xl bg-elevated px-3 py-2 text-[14px] leading-6">{x.a}</p></div>
        ))}
        <div className="flex flex-wrap gap-1.5">
          {ideas.map((i) => <button key={i} disabled={busy || empty} onClick={() => ask(i)} className="h-8 rounded-xl border border-border px-3 text-[13px] hover:bg-hover disabled:opacity-40">{i}</button>)}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="flex gap-2">
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={`Ask ${hiro.name} about this note…`} aria-label="Ask about this note" className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-[15px] outline-none focus:border-accent" />
          <button disabled={busy || empty || !question.trim()} className="h-10 rounded-xl border border-border-strong px-4 text-[14px] disabled:opacity-40">Ask</button>
        </form>
      </div>
    </section>
  );
}

export function NotesView() {
  const hydrated = useHydrated();
  const notes = useStore((s) => s.notes);
  const noteId = useStore((s) => s.noteId);
  if (!hydrated) return null;
  const s = useStore.getState();
  const note = notes.find((n) => n.id === noteId);

  const download = async (f: NoteFile) => {
    if (!(await downloadFile(f).catch(() => false))) toast.error("That file isn't saved on this device.");
  };

  const remove = (n: Note) => {
    s.removeNote(n.id);
    removeFiles(n.files ?? []);
    toast(`Deleted “${n.title || "Untitled"}”`);
  };

  if (note) {
    return (
      <div className="px-4 py-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between">
          <button onClick={() => s.set({ noteId: null })} className="flex h-9 items-center gap-1 rounded-xl pr-3 text-[14px] text-muted hover:bg-hover"><ChevronLeft className="size-5" />All notes</button>
          <div className="flex gap-1">
            <ConfirmDelete
              title={`Delete “${note.title || "Untitled"}”?`}
              description={note.files?.length ? `The note and its ${note.files.length} attached file${note.files.length > 1 ? "s" : ""} will be permanently deleted.` : "The note will be permanently deleted."}
              onConfirm={() => remove(note)}
            >
              <button aria-label="Delete note" className="grid size-9 place-items-center rounded-xl text-muted hover:bg-hover hover:text-danger"><Trash2 className="size-4" /></button>
            </ConfirmDelete>
            <button onClick={() => s.set({ noteId: null })} aria-label="Close note" className="grid size-9 place-items-center rounded-xl text-muted hover:bg-hover"><X className="size-4" /></button>
          </div>
        </div>
        <input value={note.title} onChange={(e) => s.updateNote(note.id, { title: e.target.value })} placeholder="Untitled" aria-label="Note title" autoFocus={!note.title} className="mb-3 w-full bg-transparent text-[30px] font-bold tracking-tight outline-none placeholder:text-dim" />
        {!!note.files?.length && (
          <div className="mb-3 flex flex-wrap gap-2" aria-label="Attached files">
            {note.files.map((f) => (
              <button key={f.id} onClick={() => download(f)} title="Download the original" className="flex h-9 max-w-full items-center gap-2 rounded-xl border border-border bg-surface px-3 text-[13px] hover:border-border-strong">
                <Paperclip className="size-4 shrink-0 text-muted" /><span className="truncate">{f.name}</span>
              </button>
            ))}
          </div>
        )}
        <NoteEditor key={note.id} blocks={note.blocks} onChange={(blocks) => useStore.getState().updateNote(note.id, { blocks })} />
        <HiroReview key={`r-${note.id}`} note={note} />
      </div>
    );
  }

  return (
    <div className="px-3 py-5 sm:px-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[26px] font-bold tracking-tight">Notes</h2>
        <button onClick={() => s.addNote()} className="flex h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-[14px] font-bold text-accent-fg"><Plus className="size-4" />New note</button>
      </div>
      {notes.length === 0 ? (
        <div className="grid place-items-center py-16 text-center">
          <Hiro size={96} avatar={s.hiro.avatar} mood="curious" />
          <p className="mt-4 text-[16px] font-bold">No notes yet</p>
          <p className="mt-1 max-w-[34ch] text-[14px] text-muted">Jot down a meeting or an idea. When you&apos;re done, I&apos;ll pull out the to-dos.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {[...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((n) => (
            <button key={n.id} onClick={() => s.set({ noteId: n.id })} className="flex min-h-28 flex-col rounded-2xl border border-border bg-surface p-4 text-left hover:border-border-strong">
              <span className="w-full truncate text-[16px] font-bold">{n.title || "Untitled"}</span>
              <span className="mt-1 line-clamp-2 text-[14px] text-muted">{n.blocks.map((b) => b.text).filter(Boolean).join(" · ") || "Empty note"}</span>
              <span className="mt-auto pt-2 text-[12px] text-dim">{formatDistanceToNow(new Date(n.updatedAt), { addSuffix: true })}{n.files?.length ? ` · ${n.files.length} file${n.files.length > 1 ? "s" : ""}` : ""}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
