"use client";

import * as React from "react";
import { ArrowUp, PanelRightClose, Eraser, MessageCircleQuestion, Zap, Paperclip, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { isSimpleAdd, parseQuickAdd } from "@/lib/parse";
import { modelDate } from "@/lib/dates";
import { Hiro, type HiroMood } from "@/components/hiro/hiro";
import { Typed, useBusyFace, useQuips } from "@/components/hiro/liveliness";
import { Tip } from "@/components/ui/tooltip";
import type { Status } from "@/lib/types";
import { toAttachment, type Attachment } from "@/lib/images";
import { ACCEPT, MAX_FILE, MAX_INLINE, removeFiles, saveFile, toDoc, type Doc } from "@/lib/files";
import { uploadRemote } from "@/lib/storage";
import { calendarContext, needsCalendar } from "@/lib/calendar-context";
import { noteToText, textToBlocks, type NoteFile } from "@/lib/notes";
import { cn } from "@/lib/utils";

type Action = { name: string; args: Record<string, unknown> };

function applyActions(actions: Action[]): string[] {
  const s = useStore.getState();
  const done: string[] = [];
  for (const a of actions) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const g = a.args as Record<string, any>;
    if (a.name === "create_task") {
      const proj = s.projects.find((p) => p.name.toLowerCase() === String(g.project ?? "").toLowerCase());
      const due = modelDate(g.due);
      s.addTask({
        title: g.title, dueAt: due ? due.toISOString() : null, hasTime: !!g.has_time && !!due,
        priority: ([0, 1, 2, 3, 4].includes(g.priority) ? g.priority : 0) as 0, projectId: proj?.id ?? null, createdBy: "hiro",
      });
      done.push(`Added “${g.title}”`);
    } else if (a.name === "update_task") {
      const t = s.tasks.find((x) => x.id === g.id);
      if (!t) continue;
      const patch: Record<string, unknown> = {};
      if (g.title) patch.title = g.title;
      if (g.priority !== undefined) patch.priority = g.priority;
      if (g.due === "none") { patch.dueAt = null; patch.hasTime = false; }
      else if (g.due) { const d = modelDate(g.due); if (d) { patch.dueAt = d.toISOString(); patch.hasTime = !!g.has_time; } }
      s.updateTask(g.id, patch);
      if (g.status) s.setStatus(g.id, g.status as Status);
      done.push(`Updated “${t.title}”`);
    } else if (a.name === "delete_task") {
      const removed = s.removeTask(g.id);
      if (removed) {
        done.push(`Deleted “${removed.title}”`);
        toast(`Hiro deleted “${removed.title.slice(0, 40)}”`, { action: { label: "Undo", onClick: () => useStore.getState().restoreTask(removed) }, duration: 8000 });
      }
    } else if (a.name === "set_note") {
      const t = s.tasks.find((x) => x.id === g.id);
      if (!t) continue;
      s.updateTask(g.id, { resumeNote: g.note ?? t.resumeNote, nextStep: g.next_step ?? t.nextStep });
      done.push(`Noted on “${t.title}”`);
    }
  }
  return done;
}

const ASK_IDEAS = ["What should I focus on today?", "What's overdue?", "What did I leave unfinished?"];

const IDEAS = ["What should I focus on today?", "add dentist friday 3pm", "Move overdue tasks to tomorrow", "What did I leave unfinished?"];

const LINES: Partial<Record<HiroMood, string>> = {
  thinking: "thinking…", success: "nice, got it!", love: "you did it!", surprised: "whoa!", curious: "hmm?", listening: "listening…", sleepy: "so quiet…", error: "oops",
};

/** Runs after the task is already saved, so adding stays instant. */
async function polish(taskId: string, original: string) {
  try {
    const res = await fetch("/api/hiro/polish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: original }) });
    if (!res.ok) return;
    const j: { title: string; question?: string | null } = await res.json();
    const s = useStore.getState();
    if (s.tasks.find((t) => t.id === taskId)?.title !== original) return; // edited or removed meanwhile
    const changed = j.title.toLowerCase() !== original.toLowerCase();
    const apply = s.hiro.autonomy !== "ask";
    if (changed && apply) {
      s.updateTask(taskId, { title: j.title });
      s.say({ from: "hiro", text: `I fixed the spelling: “${j.title}”.`, fix: { taskId, other: original, label: "Keep my spelling" } });
    } else if (changed) {
      s.say({ from: "hiro", text: `Did you mean “${j.title}”?`, fix: { taskId, other: j.title, label: "Yes, fix it" } });
    } else if (j.title !== original && apply) {
      s.updateTask(taskId, { title: j.title }); // capitalisation only: not worth a message
    }
    if (j.question) {
      s.say({ from: "hiro", text: j.question });
      s.react("curious", 2500);
    }
  } catch {
    // offline: the task is saved as typed
  }
}

/** Saves the originals on this device, then writes the note that points to them. */
async function makeNote(title: string, content: string, images: Attachment[], docs: Doc[]) {
  const files: NoteFile[] = [];
  const originals: { meta: NoteFile; blob: () => Promise<Blob> }[] = [
    ...docs.map((d) => ({ meta: { id: d.id, name: d.name, mime: d.mime, size: d.size, path: d.path }, blob: async () => d.blob })),
    ...images.map((i) => ({ meta: { id: crypto.randomUUID(), name: i.name.replace(/\.\w+$/, "") + ".jpg", mime: i.mime, size: Math.round(i.data.length * 0.75) }, blob: async () => (await fetch(i.preview)).blob() })),
  ];
  for (const o of originals) {
    try {
      files.push(await saveFile(o.meta, await o.blob()));
    } catch {
      toast.error(`Couldn't keep a copy of ${o.meta.name}.`);
    }
  }
  const s = useStore.getState();
  const open = s.noteId; // don't pull the user away from the note they're on
  const id = s.addNote({ title, blocks: textToBlocks(content), files });
  s.set({ noteId: open });
  return id;
}

/** PDFs that don't fit in the request are uploaded to storage, and the server reads them from there. */
async function prepare(docs: Doc[], images: Attachment[]) {
  let room = MAX_INLINE - images.reduce((n, i) => n + i.data.length * 0.75, 0);
  const out: Doc[] = [];
  for (const d of docs) {
    if (d.mime !== "application/pdf") out.push(d);
    else if (d.pdf && d.size <= room) {
      room -= d.size;
      out.push(d);
    } else {
      try {
        out.push({ ...d, pdf: undefined, path: await uploadRemote(d, d.blob) });
      } catch {
        await removeFiles(out);
        throw new UploadError(`I couldn't upload ${d.name}. Large PDFs need cloud storage, which may not be set up yet.`);
      }
    }
  }
  return out;
}

class UploadError extends Error {}

let busy = false;

async function send(q: string, images: Attachment[] = [], docs: Doc[] = []) {
  if ((!q && !images.length && !docs.length) || busy) return;
  const s = useStore.getState();
  const history = s.chat.slice(-10).map((c) => ({ from: c.from, text: [c.text, ...(c.files ?? []).map((f) => `(attached ${f})`), ...(c.done ?? [])].filter(Boolean).join(" · ").slice(0, 2000) }));
  // the latest note Hiro made, so "add the deadlines from that file" works
  const lastNoteId = s.chat.slice(-10).findLast((c) => c.noteId)?.noteId;
  const lastNote = s.notes.find((n) => n.id === lastNoteId);
  s.say({ from: "me", text: q, thumbs: images.length ? images.map((i) => i.thumb) : undefined, files: docs.length ? docs.map((d) => d.name) : undefined });

  // Instant local path — no network wait for the most common action.
  const mode = s.chatMode;
  const m = mode === "ask" || images.length || docs.length ? null : q.match(/^(?:add|new|todo|remind me to|remind me)\s+(.+)/i);
  if (m && isSimpleAdd(m[1])) {
    const p = parseQuickAdd(m[1], s.projects);
    if (p.title) {
      const task = s.addTask({ title: p.title, dueAt: p.dueAt, hasTime: p.hasTime, priority: p.priority ?? 0, projectId: p.projectId, createdBy: "hiro" });
      s.say({ from: "hiro", text: "Added it.", done: [`Added “${p.title}”`] });
      polish(task.id, p.title);
      return;
    }
  }

  busy = true;
  s.react("thinking", 0);
  s.set({ pending: true });
  let sent: Doc[] = [];
  let kept = false;
  try {
    sent = await prepare(docs, images);
    const snapshot = s.tasks
      .filter((t) => t.status !== "done" && t.status !== "canceled")
      .map((t) => ({ id: t.id, title: t.title, status: t.status, priority: t.priority, due: t.dueAt, project: s.projects.find((p) => p.id === t.projectId)?.name ?? null, note: t.resumeNote || undefined }));
    const recent = [q, ...history.filter((h) => h.from === "me").slice(-2).map((h) => h.text)];
    const calendar = needsCalendar(recent) ? await calendarContext(s.calShown) : undefined;
    const res = await fetch("/api/hiro/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: q, history, mode, images: images.map((i) => ({ mime: i.mime, data: i.data })), files: sent.map((d) => ({ name: d.name, pdf: d.pdf, text: d.text, path: d.path })), calendar, note: lastNote ? noteToText(lastNote).slice(0, 8000) : undefined, tasks: snapshot, projects: s.projects.map((p) => p.name), now: new Date().toString(),
        settings: { name: s.hiro.name, tone: s.hiro.tone, autonomy: s.hiro.autonomy, customPrompt: s.hiro.customPrompt },
      }),
    });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error ?? "failed");
    const actions: Action[] = mode === "agent" ? (j.actions ?? []) : [];
    const done = applyActions(images.length || docs.length ? actions.filter((a) => a.name !== "delete_task") : actions);
    const draft = actions.find((a) => a.name === "create_note")?.args;
    let noteId: string | undefined;
    // an attached file always ends up as a note, even if the model only answered in prose
    if (mode === "agent" && (draft || (docs.length && j.reply))) {
      const title = String(draft?.title || docs[0]?.name.replace(/\.\w+$/, "") || "Note from Hiro");
      noteId = await makeNote(title, String(draft?.content || j.reply || ""), images, sent);
      kept = true;
      done.push(`Saved note “${title}”`);
    }
    const text = String(j.reply || (done.length ? "Done." : "Hmm, I didn't catch that.")).replaceAll("**", "").replace(/^\s*\* /gm, "• ");
    useStore.getState().say({ from: "hiro", text, done, noteId });
    useStore.getState().react(done.length ? "success" : j.reply ? "idle" : "curious");
  } catch (e) {
    useStore.getState().say({ from: "hiro", text: e instanceof UploadError ? e.message : "I couldn't reach my brain just now. “add …” still works offline." });
    useStore.getState().react("error");
  } finally {
    if (!kept) removeFiles(sent.filter((d) => d.path)); // nothing points to these uploads
    busy = false;
    useStore.getState().set({ pending: false });
  }
}

/** Right-hand agent sidebar. */
export function HiroPanel({ className }: { className?: string }) {
  const hiro = useStore((s) => s.hiro);
  const chat = useStore((s) => s.chat);
  const mood = useStore((s) => s.mood);
  const pending = useStore((s) => s.pending);
  const [text, setText] = React.useState("");
  const mode = useStore((s) => s.chatMode);
  const [files, setFiles] = React.useState<Attachment[]>([]);
  const [docs, setDocs] = React.useState<Doc[]>([]);
  const router = useRouter();
  const [dragging, setDragging] = React.useState(false);
  const picker = React.useRef<HTMLInputElement>(null);
  const attach = async (list: Iterable<File>) => {
    for (const f of [...list]) {
      if (f.type.startsWith("image/")) {
        try {
          const a = await toAttachment(f);
          setFiles((cur) => (cur.length >= 3 ? cur : [...cur, a]));
        } catch {
          toast.error("Couldn't read that image. Try a PNG or JPG.");
        }
        continue;
      }
      try {
        const d = await toDoc(f);
        setDocs((cur) => {
          const pdfBytes = [...cur, d].reduce((n, x) => n + (x.mime === "application/pdf" ? x.size : 0), 0);
          if (cur.length >= 3 || pdfBytes > MAX_FILE) {
            toast.error("That's too much at once. Up to 3 files, and 50 MB of PDFs.", { id: "too-many" });
            return cur;
          }
          return [...cur, d];
        });
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't read that file.");
      }
    }
  };
  const [focused, setFocused] = React.useState(false);
  const endRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [chat.length, mood, pending]);

  // dozes off after a quiet minute, wakes on the next move
  React.useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const wake = () => {
      clearTimeout(t);
      if (useStore.getState().mood === "sleepy") useStore.getState().react("surprised", 900);
      t = setTimeout(() => useStore.getState().react("sleepy", 0), 60_000);
    };
    wake();
    window.addEventListener("pointerdown", wake);
    window.addEventListener("keydown", wake);
    return () => { clearTimeout(t); window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); };
  }, []);

  // only replies that arrive while the panel is open get typed out
  const last = chat.at(-1);
  const [typedId, setTypedId] = React.useState(() => last?.id);
  const typingId = last?.from === "hiro" && last.id !== typedId ? last.id : undefined;
  const busyFace = useBusyFace(pending ? "thinking" : typingId ? "typing" : null);
  const quip = useQuips(!busyFace && !focused && !text && (mood === "idle" || mood === "sleepy"));
  const shown: HiroMood = busyFace?.mood ?? quip?.mood ?? (mood === "idle" && focused ? "listening" : mood);
  const submit = (q: string) => {
    if (busy) return;
    setText("");
    setFiles([]);
    setDocs([]);
    send(q.trim(), files, docs);
  };
  const close = () => useStore.getState().set({ panelOpen: false, hiroOpen: false });
  const pokes: HiroMood[] = ["surprised", "love", "curious", "success"];

  return (
    <aside
      aria-label={`Chat with ${hiro.name}`}
      data-tour="chat"
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); attach(e.dataTransfer.files); }}
      onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); attach(e.clipboardData.files); } }}
      className={cn("flex min-h-0 flex-col border-l border-border bg-surface", dragging && "outline-2 -outline-offset-4 outline-dashed outline-accent", className)}
    >
      <div className="relative flex shrink-0 flex-col items-center border-b border-border bg-accent-soft pb-3 pt-6">
        <div className="absolute right-2 top-2 flex gap-1">
          {chat.length > 0 && <Tip label="Clear chat"><button onClick={() => useStore.getState().set({ chat: [] })} aria-label="Clear chat" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover"><Eraser className="size-4" /></button></Tip>}
          <Tip label="Hide chat" shortcut={["]"]}><button onClick={close} aria-label="Hide chat" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover"><PanelRightClose className="size-4" /></button></Tip>
        </div>
        <button onClick={() => useStore.getState().react(pokes[Math.floor(Math.random() * pokes.length)], 1600)} aria-label={`Poke ${hiro.name}`} className="cursor-pointer active:scale-95">
          <Hiro size={104} avatar={hiro.avatar} mood={shown} track={shown === "idle" || shown === "listening"} />
        </button>
        <div className="mt-1 text-[17px] font-bold">{hiro.name}</div>
        <div className="flex h-6 max-w-full items-center px-3 text-[13px] text-muted">
          {quip && !busyFace
            ? <span key={quip.line} className="truncate rounded-full border border-border bg-surface px-2.5 py-0.5 text-text" style={{ animation: "hiro-pop 0.35s cubic-bezier(.2,1.6,.4,1) both" }}>{quip.line}</span>
            : <span className="truncate">{busyFace?.line ?? LINES[shown] ?? "your to-do buddy"}</span>}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {chat.length === 0 && (
          <div className="space-y-2 pt-1">
            <p className="text-[14px] text-muted">{mode === "agent" ? "Tell me what to add or change, or ask about your day." : "Ask me anything. I won't change your tasks."}</p>
            {(mode === "agent" ? IDEAS : ASK_IDEAS).map((i) => <button key={i} onClick={() => submit(i)} className="block w-full rounded-xl border border-border px-3 py-2 text-left text-[14px] hover:bg-hover">{i}</button>)}
          </div>
        )}
        {chat.map((m) => (
          <div key={m.id} className={cn("flex", m.from === "me" ? "justify-end" : "items-end gap-2")}>
            {m.from === "hiro" && <Hiro size={26} avatar={hiro.avatar} animate={false} />}
            <div className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-[14px] leading-5", m.from === "me" ? "rounded-br-md bg-accent text-accent-fg" : "rounded-bl-md bg-elevated")}>
              {m.thumbs && (
                <div className={cn("flex flex-wrap gap-1", m.text && "mb-1.5")}>
                  {m.thumbs.map((t, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={t} alt="Attached" className="max-h-24 rounded-lg" />
                  ))}
                </div>
              )}
              {m.files?.map((f) => <div key={f} className="mb-1 flex items-center gap-1.5 text-[13px]"><Paperclip className="size-3.5 shrink-0" /><span className="truncate">{f}</span></div>)}
              {m.id === typingId ? <Typed text={m.text} onStep={() => endRef.current?.scrollIntoView({ block: "end" })} onDone={() => setTypedId(m.id)} /> : m.text}
              {m.fix && (
                <button
                  type="button"
                  onClick={() => {
                    const s = useStore.getState();
                    s.updateTask(m.fix!.taskId, { title: m.fix!.other });
                    s.set({ chat: s.chat.map((c) => (c.id === m.id ? { ...c, fix: undefined, text: `Done: “${m.fix!.other}”.` } : c)) });
                  }}
                  className="mt-1.5 block rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[13px] hover:bg-hover"
                >
                  {m.fix.label}
                </button>
              )}
              {m.done?.map((d, i) => <div key={i} className="mt-1.5 rounded-lg border border-border bg-surface px-2 py-1 text-[13px] text-muted">✓ {d}</div>)}
              {m.noteId && (
                <button
                  type="button"
                  onClick={() => { useStore.getState().set({ noteId: m.noteId, hiroOpen: false }); router.push("/app/notes"); }}
                  className="mt-1.5 block rounded-lg border border-border-strong bg-surface px-2.5 py-1 text-[13px] hover:bg-hover"
                >
                  Open note
                </button>
              )}
            </div>
          </div>
        ))}
        {pending && (
          <div className="flex items-end gap-2" role="status" aria-label={`${hiro.name} is thinking`}>
            <Hiro size={30} avatar={hiro.avatar} mood={busyFace?.mood ?? "thinking"} />
            <div className="flex gap-1 rounded-2xl rounded-bl-md bg-elevated px-3 py-3.5">
              {[0, 150, 300].map((d) => <span key={d} className="size-1.5 animate-bounce rounded-full bg-muted motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />)}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="mx-3 mt-2 flex shrink-0 items-center gap-2">
        <div role="radiogroup" aria-label="Chat mode" className="inline-flex rounded-xl border border-border bg-elevated/60 p-0.5">
          {([["agent", "Agent", Zap, "Adds, edits and completes tasks"], ["ask", "Ask", MessageCircleQuestion, "Answers only, changes nothing"]] as const).map(([v, label, Icon, hint]) => (
            <Tip key={v} label={label} hint={hint} tipKey={`mode-${v}`}>
              <button type="button" role="radio" aria-checked={mode === v} onClick={() => useStore.getState().set({ chatMode: v })}
                className={cn("flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-muted", mode === v && "bg-surface font-bold text-text shadow-sm")}>
                <Icon className="size-3.5" />{label}
              </button>
            </Tip>
          ))}
        </div>
      </div>

      {files.length > 0 && (
        <div className="mx-3 mt-2 flex shrink-0 flex-wrap gap-2">
          {files.map((f, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.preview} alt={f.name} className="size-16 rounded-xl border border-border object-cover" />
              <button type="button" onClick={() => setFiles((c) => c.filter((_, j) => j !== i))} aria-label="Remove image" className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-text text-bg"><X className="size-3" /></button>
            </div>
          ))}
        </div>
      )}
      {docs.length > 0 && (
        <div className="mx-3 mt-2 flex shrink-0 flex-wrap gap-2">
          {docs.map((d) => (
            <div key={d.id} className="flex h-8 max-w-full items-center gap-1.5 rounded-xl border border-border bg-bg pl-2.5 pr-1 text-[13px]">
              <Paperclip className="size-3.5 shrink-0 text-muted" />
              <span className="truncate">{d.name}</span>
              <button type="button" onClick={() => setDocs((c) => c.filter((x) => x.id !== d.id))} aria-label={`Remove ${d.name}`} className="grid size-6 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover"><X className="size-3.5" /></button>
            </div>
          ))}
        </div>
      )}
      <input ref={picker} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { attach(e.target.files ?? []); e.target.value = ""; }} />

      <form onSubmit={(e) => { e.preventDefault(); submit(text); }} className="m-3 mt-2 flex shrink-0 items-center gap-2 rounded-2xl border border-border-strong bg-bg py-1.5 pl-3 pr-1.5 focus-within:border-accent">
        <Tip label="Attach file" hint="PDF, Word, PowerPoint, text or image. Or paste / drop it" tipKey="attach">
          <button type="button" data-tour="attach" onClick={() => picker.current?.click()} aria-label="Attach file" className="-ml-1.5 grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-text"><Paperclip className="size-5" /></button>
        </Tip>
        <input
          id="hiro-input" value={text} onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          onKeyDown={(e) => { if (e.key === "Escape") (e.target as HTMLInputElement).blur(); }}
          placeholder={mode === "agent" ? `Tell ${hiro.name} what to do…` : `Ask ${hiro.name}…`} autoComplete="off" enterKeyHint="send"
          className="h-8 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-dim"
        />
        <button type="submit" disabled={!text.trim() && !files.length && !docs.length} aria-label="Send" className="grid size-9 place-items-center rounded-xl bg-accent text-accent-fg disabled:opacity-30"><ArrowUp className="size-4" /></button>
      </form>
    </aside>
  );
}
