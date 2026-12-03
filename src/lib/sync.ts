"use client";

import * as React from "react";
import { get } from "idb-keyval";
import { createClient } from "@/utils/supabase/client";
import { freshData, isUntouchedSample, useStore, type ChatMsg } from "./store";
import { changes, merge, type Records, type Row, type Seen } from "./sync-merge";
import { uploadRemote } from "./storage";
import type { Note } from "./notes";
import type { HiroSettings, Project, Task } from "./types";

type State = ReturnType<typeof useStore.getState>;

/** The parts of the store that belong to the account. Panel layout and the like stay per device. */
function toRecords(s: State): Records {
  const out: Records = new Map();
  for (const t of s.tasks) out.set(`task/${t.id}`, t);
  for (const p of s.projects) out.set(`project/${p.id}`, p);
  for (const n of s.notes) out.set(`note/${n.id}`, n);
  out.set("pref/hiro", s.hiro);
  out.set("pref/app", { onboarded: s.onboarded, calShown: s.calShown, chatMode: s.chatMode });
  // picture previews are heavy and stay on the device that made them
  out.set("pref/chat", { messages: s.chat.map((m) => ({ ...m, thumbs: undefined })) });
  return out;
}

/** Keeps the current order, drops what's gone and adds newcomers, newest first when they carry a date. */
function list<T extends { id: string; createdAt?: string }>(current: T[], kind: string, records: Records): T[] {
  const kept = current.flatMap((x) => (records.has(`${kind}/${x.id}`) ? [records.get(`${kind}/${x.id}`) as unknown as T] : []));
  const have = new Set(current.map((x) => x.id));
  const added = [...records].flatMap(([k, v]) => (k.startsWith(`${kind}/`) && !have.has(k.slice(kind.length + 1)) ? [v as unknown as T] : []));
  if (!added.length) return kept;
  const all = [...kept, ...added];
  return added[0].createdAt ? all.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")) : all;
}

function fromRecords(s: State, records: Records) {
  const app = records.get("pref/app") as Pick<State, "onboarded" | "calShown" | "chatMode"> | undefined;
  const chat = records.get("pref/chat") as { messages: ChatMsg[] } | undefined;
  const thumbs = new Map(s.chat.map((m) => [m.id, m.thumbs]));
  return {
    tasks: list<Task>(s.tasks, "task", records),
    projects: list<Project>(s.projects, "project", records),
    notes: list<Note>(s.notes, "note", records),
    hiro: (records.get("pref/hiro") as HiroSettings | undefined) ?? s.hiro,
    ...(app && { onboarded: app.onboarded, calShown: app.calShown, chatMode: app.chatMode }),
    ...(chat && { chat: chat.messages.map((m) => (thumbs.get(m.id) ? { ...m, thumbs: thumbs.get(m.id) } : m)) }),
  };
}

const PAGE = 1000;

async function pull(userId: string, cursor: string | null) {
  const rows: (Row & { updated_at: string })[] = [];
  // look back a minute so a write that landed late is not skipped
  const since = cursor ? new Date(Date.parse(cursor) - 60_000).toISOString() : null;
  for (let from = 0; ; from += PAGE) {
    let q = createClient().from("items").select("kind,id,data,deleted,updated_at").eq("user_id", userId).order("updated_at").order("kind").order("id").range(from, from + PAGE - 1);
    if (since) q = q.gt("updated_at", since);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...(data as typeof rows));
    if (data.length < PAGE) return rows;
  }
}

async function push(userId: string, alive: () => boolean) {
  const pending = changes(toRecords(useStore.getState()), useStore.getState().sync.seen);
  if (!pending.length) return;
  useStore.setState({ syncState: "saving" });
  const send = async (batch: typeof pending) => {
    const { error } = await createClient().from("items").upsert(batch.map((c) => ({ user_id: userId, kind: c.kind, id: c.id, data: c.data, deleted: c.deleted })));
    if (error) throw error;
    if (!alive()) return;
    useStore.setState((s) => {
      const seen: Seen = { ...s.sync.seen };
      for (const c of batch) if (c.print) seen[c.key] = c.print; else delete seen[c.key];
      return { sync: { ...s.sync, seen } };
    });
  };
  let failed: unknown;
  for (let i = 0; i < pending.length; i += 100) {
    const batch = pending.slice(i, i + 100);
    // one bad row must not hold back all the others
    await send(batch).catch(async () => { for (const c of batch) await send([c]).catch((e) => { failed = e; }); });
  }
  if (failed) throw failed;
}

async function cycle(userId: string, alive: () => boolean) {
  const rows = await pull(userId, useStore.getState().sync.cursor);
  if (!alive()) return;
  useStore.setState((s) => {
    const local = toRecords(s);
    // a new device starts with sample to-dos; an account that already has things doesn't need them again
    if (s.sync.owner === null && rows.some((r) => r.kind === "task")) {
      for (const t of s.tasks) if (isUntouchedSample(t)) local.delete(`task/${t.id}`);
    }
    const merged = merge(local, s.sync.seen, rows);
    const data = rows.length ? fromRecords(s, merged.records) : {};
    const cursor = rows.at(-1)?.updated_at ?? s.sync.cursor;
    return { ...data, sync: { owner: userId, cursor, seen: merged.seen } };
  });
  await push(userId, alive);
}

/** Files saved before they could be uploaded exist on this device only: send them up. */
async function backfillFiles() {
  for (const note of useStore.getState().notes) {
    for (const f of note.files ?? []) {
      if (f.path) continue;
      const blob = await get<Blob>(`tyd.file.${f.id}`).catch(() => undefined);
      if (!blob) continue;
      const path = await uploadRemote(f, blob).catch(() => null);
      const latest = useStore.getState().notes.find((n) => n.id === note.id);
      if (path && latest) useStore.getState().updateNote(note.id, { files: latest.files?.map((x) => (x.id === f.id ? { ...x, path } : x)) });
    }
  }
}

let flushNow: (() => Promise<void>) | null = null;
/** Sends anything still waiting, e.g. before signing out. */
export const flushSync = () => flushNow?.() ?? Promise.resolve();

export function useSync(userId?: string) {
  React.useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let running: Promise<void> | null = null;
    let again = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let backfilled = false;
    const alive = () => !stopped;

    // someone else's things are on this device: never show or upload them
    const { owner } = useStore.getState().sync;
    if (owner && owner !== userId) useStore.setState(freshData());
    useStore.setState({ syncState: "loading" });

    const run = (): Promise<void> => {
      if (running) { again = true; return running; }
      running = (async () => {
        try {
          do { again = false; await cycle(userId, alive); } while (again && !stopped);
          if (stopped) return;
          useStore.setState({ syncState: "saved" });
          if (!backfilled) { backfilled = true; void backfillFiles(); }
        } catch (e) {
          console.warn("sync failed", e);
          if (!stopped) useStore.setState({ syncState: "offline" });
        } finally {
          running = null;
        }
      })();
      return running;
    };
    const soon = () => { clearTimeout(timer); timer = setTimeout(run, 800); };

    const unsubscribe = useStore.subscribe((s, p) => {
      if (s.tasks !== p.tasks || s.projects !== p.projects || s.notes !== p.notes || s.hiro !== p.hiro || s.chat !== p.chat || s.onboarded !== p.onboarded || s.calShown !== p.calShown || s.chatMode !== p.chatMode) soon();
    });
    const visible = () => { void run(); };
    const poll = setInterval(() => { if (document.visibilityState === "visible") void run(); }, 30_000);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", visible);
    flushNow = () => { clearTimeout(timer); return run(); };
    void run();

    return () => {
      stopped = true;
      flushNow = null;
      clearTimeout(timer);
      clearInterval(poll);
      unsubscribe();
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", visible);
    };
  }, [userId]);
}
