import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/utils/supabase/server";
import { GCAL_COOKIE, cookieOptions, refreshAccess, seal, unseal } from "@/lib/google";
import { GOOGLE_CALENDAR } from "@/lib/features";

export type CalEvent = {
  id: string; title: string; start: string; end: string; allDay: boolean; link: string; calendar: string; color: string;
  kind: "event" | "task"; calendarId: string; eventId: string; editable: boolean; recurring: boolean; done: boolean;
};
export type Cal = { id: string; name: string; color: string; selected: boolean; writable: boolean };
/** Google Calendar's per-event palette; an event's own color wins over its calendar's. */
const EVENT_COLORS: Record<string, string> = {
  "1": "#7986cb", "2": "#33b679", "3": "#8e24aa", "4": "#e67c73", "5": "#f6bf26", "6": "#f4511e",
  "7": "#039be5", "8": "#616161", "9": "#3f51b5", "10": "#0b8043", "11": "#d50000",
};

type GEvent = { colorId?: string; id: string; recurringEventId?: string; eventType?: string; status?: string; summary?: string; htmlLink: string; start: { date?: string; dateTime?: string }; end: { date?: string; dateTime?: string } };

const CAL = "https://www.googleapis.com/calendar/v3";
const TASKS = "https://tasks.googleapis.com/tasks/v1";

async function g(url: string, token: string) {
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
  if (res.ok) return { ok: true as const, data: await res.json() };
  const text = await res.text();
  const reason = /accessNotConfigured|has not been used|is disabled/i.test(text) ? "api_disabled" : /insufficient/i.test(text) ? "scope" : res.status === 401 ? "expired" : "google";
  return { ok: false as const, reason };
}

/** Signed-in user + a fresh Google access token (or the response explaining why not). */
async function session() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { fail: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  if (!GOOGLE_CALENDAR) return { fail: NextResponse.json({ connected: false, events: [] }) };

  const jar = await cookies();
  let tokens = unseal(jar.get(GCAL_COOKIE)?.value);
  if (!tokens || tokens.uid !== user.id) return { fail: NextResponse.json({ connected: false, events: [] }) };

  let renewed = false;
  if (tokens.exp < Date.now()) {
    const next = await refreshAccess(tokens);
    if (!next) return { fail: NextResponse.json({ connected: false, events: [], reason: "expired" }) };
    tokens = next;
    renewed = true;
  }
  const fresh = tokens;
  const done = (out: NextResponse) => {
    if (renewed) out.cookies.set(GCAL_COOKIE, seal(fresh), cookieOptions);
    return out;
  };
  return { token: fresh.access, done };
}

export async function GET(req: Request) {
  const s = await session();
  if ("fail" in s) return s.fail!;
  const token = s.token;

  const q = new URL(req.url).searchParams;
  const from = q.get("from") ?? new Date().toISOString();
  const to = q.get("to") ?? new Date(Date.now() + 42 * 864e5).toISOString();
  const notices: string[] = [];

  // 1. every calendar the user has ticked in Google Calendar (falls back to primary without the list permission)
  const list = await g(`${CAL}/users/me/calendarList?maxResults=100`, token);
  let calendars: Cal[] = [{ id: "primary", name: "Google Calendar", color: "#2e9d68", selected: true, writable: true }];
  if (list.ok) {
    calendars = (list.data.items ?? [])
      .map((c: { id: string; summary: string; summaryOverride?: string; backgroundColor?: string; selected?: boolean; primary?: boolean; accessRole?: string }) => ({
        id: c.id, name: c.summaryOverride ?? c.summary, color: c.backgroundColor ?? "#2e9d68",
        selected: !!(c.selected || c.primary), writable: c.accessRole === "owner" || c.accessRole === "writer",
      }))
      .sort((a: Cal, b: Cal) => Number(b.selected) - Number(a.selected));
  } else if (list.reason === "scope") notices.push("calendar_list");

  const params = new URLSearchParams({ timeMin: from, timeMax: to, singleEvents: "true", orderBy: "startTime", maxResults: "250" });
  const results = await Promise.all(calendars.slice(0, 25).map(async (c) => ({ c, r: await g(`${CAL}/calendars/${encodeURIComponent(c.id)}/events?${params}`, token) })));

  const failed = results.find((x) => !x.r.ok);
  if (failed && !failed.r.ok && results.every((x) => !x.r.ok)) return NextResponse.json({ connected: false, events: [], reason: failed.r.reason });

  const events: CalEvent[] = results.flatMap(({ c, r }) =>
    !r.ok ? [] : ((r.data.items ?? []) as GEvent[]).filter((e) => e.status !== "cancelled").map((e) => ({
      id: `${c.id}:${e.id}`,
      title: e.summary ?? "(no title)",
      start: e.start.dateTime ?? `${e.start.date}T00:00:00`,
      end: e.end.dateTime ?? `${e.end.date}T00:00:00`,
      allDay: !e.start.dateTime,
      link: e.htmlLink,
      calendar: c.name,
      color: (e.colorId && EVENT_COLORS[e.colorId]) || c.color,
      kind: "event" as const, calendarId: c.id, eventId: e.id,
      editable: c.writable && (!e.eventType || e.eventType === "default"),
      recurring: !!e.recurringEventId, done: false,
    })),
  );

  // 2. Google Tasks (a separate Google API)
  const lists = await g(`${TASKS}/users/@me/lists?maxResults=20`, token);
  if (!lists.ok) notices.push(lists.reason === "api_disabled" ? "tasks_disabled" : "tasks_scope");
  else {
    const tp = new URLSearchParams({ dueMin: from, dueMax: to, maxResults: "100", showCompleted: "true", showHidden: "true" });
    await Promise.all((lists.data.items ?? []).map(async (l: { id: string; title: string }) => {
      const r = await g(`${TASKS}/lists/${encodeURIComponent(l.id)}/tasks?${tp}`, token);
      if (!r.ok) return;
      for (const t of (r.data.items ?? []) as { id: string; title?: string; due?: string; webViewLink?: string; status?: string }[]) {
        if (!t.due) continue;
        const day = t.due.slice(0, 10); // Google Tasks due dates carry no time
        const next = new Date(`${day}T00:00:00Z`);
        next.setUTCDate(next.getUTCDate() + 1);
        events.push({ id: `task:${t.id}`, title: t.title || "(no title)", start: `${day}T00:00:00`, end: `${next.toISOString().slice(0, 10)}T00:00:00`, allDay: true, link: t.webViewLink ?? "https://tasks.google.com", calendar: `Google Tasks · ${l.title}`, color: "#4285f4", kind: "task", calendarId: l.id, eventId: t.id!, editable: true, recurring: false, done: t.status === "completed" });
      }
    }));
  }

  events.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  if (lists.ok) calendars.push({ id: "tasks", name: "Google Tasks", color: "#4285f4", selected: true, writable: false });
  return s.done(NextResponse.json({ connected: true, events, calendars, notices }));
}

/* ---------------------------------------------------------------- writes */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const when = z.object({ allDay: z.boolean(), start: z.string().min(10).max(40), end: z.string().min(10).max(40) });
const target = { kind: z.enum(["event", "task"]), calendarId: z.string().min(1).max(300), eventId: z.string().min(1).max(1100) };
const Create = z.object({ calendarId: target.calendarId, title: z.string().trim().min(1).max(500), when });
const Update = z.object({ ...target, title: z.string().trim().min(1).max(500).optional(), when: when.optional(), done: z.boolean().optional() });
const Remove = z.object(target);

/** Google needs the unused half nulled when switching between all-day and timed. */
function times(w: z.infer<typeof when>) {
  if (w.allDay) {
    return { start: { date: day.parse(w.start.slice(0, 10)), dateTime: null }, end: { date: day.parse(w.end.slice(0, 10)), dateTime: null } };
  }
  return { start: { dateTime: new Date(w.start).toISOString(), date: null }, end: { dateTime: new Date(w.end).toISOString(), date: null } };
}

const eventsUrl = (cal: string, id?: string) => `${CAL}/calendars/${encodeURIComponent(cal)}/events${id ? `/${encodeURIComponent(id)}` : ""}`;
const taskUrl = (list: string, id: string) => `${TASKS}/lists/${encodeURIComponent(list)}/tasks/${encodeURIComponent(id)}`;

async function write<T>(req: Request, schema: z.ZodType<T>, run: (body: T) => { url: string; method: string; body?: unknown }) {
  const s = await session();
  if ("fail" in s) return s.fail!.status === 401 ? s.fail! : NextResponse.json({ reason: "expired" }, { status: 403 });
  let call;
  try {
    call = run(schema.parse(await req.json()));
  } catch {
    return NextResponse.json({ reason: "invalid" }, { status: 400 });
  }
  const res = await fetch(call.url, {
    method: call.method,
    headers: { authorization: `Bearer ${s.token}`, "content-type": "application/json" },
    body: call.body ? JSON.stringify(call.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    const reason = /insufficient/i.test(text) ? "scope" : res.status === 403 ? "forbidden" : "google";
    return s.done(NextResponse.json({ reason }, { status: 502 }));
  }
  return s.done(NextResponse.json({ ok: true }));
}

export async function POST(req: Request) {
  return write(req, Create, (b) => ({ url: eventsUrl(b.calendarId), method: "POST", body: { summary: b.title, ...times(b.when) } }));
}

export async function PATCH(req: Request) {
  return write(req, Update, (b) =>
    b.kind === "task"
      ? {
          url: taskUrl(b.calendarId, b.eventId), method: "PATCH",
          body: {
            ...(b.title ? { title: b.title } : {}),
            ...(b.when ? { due: `${day.parse(b.when.start.slice(0, 10))}T00:00:00.000Z` } : {}),
            ...(b.done === undefined ? {} : b.done ? { status: "completed" } : { status: "needsAction", completed: null }),
          },
        }
      : { url: eventsUrl(b.calendarId, b.eventId), method: "PATCH", body: { ...(b.title ? { summary: b.title } : {}), ...(b.when ? times(b.when) : {}) } },
  );
}

/** DELETE with a JSON body removes one item; without one it disconnects Google (used on sign out). */
export async function DELETE(req: Request) {
  if (req.headers.get("content-type")?.includes("json")) {
    return write(req, Remove, (b) => ({ url: b.kind === "task" ? taskUrl(b.calendarId, b.eventId) : eventsUrl(b.calendarId, b.eventId), method: "DELETE" }));
  }
  const out = NextResponse.json({ ok: true });
  out.cookies.delete(GCAL_COOKIE);
  return out;
}
