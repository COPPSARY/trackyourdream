import * as chrono from "chrono-node";
import type { Priority, Project } from "./types";

export type Parsed = {
  title: string;
  dueAt: string | null;
  hasTime: boolean;
  priority: Priority | null;
  projectId: string | null;
  tokens: { kind: "date" | "priority" | "project"; text: string }[];
};

const PRI: Record<string, Priority> = { urgent: 1, "1": 1, high: 2, "2": 2, med: 3, medium: 3, "3": 3, low: 4, "4": 4 };

/**
 * True only for one plain to-do ("dentist friday 3pm"), safe to save without the model.
 * Lists, several dates, long messages and references like "add it" need Hiro to understand them.
 */
export function isSimpleAdd(text: string): boolean {
  const t = text.trim();
  if (t.length > 60 || /[,;?\n]/.test(t)) return false;
  if (/^(it|this|that|these|those|them|all|everything)\b/i.test(t)) return false;
  if (/\b(and|then|also|tasks?|to-?do list)\b/i.test(t)) return false;
  return chrono.parse(t).length <= 1;
}

/** "call mom tomorrow 5pm !high #family" → structured. Runs locally, synchronously (speed contract). */
export function parseQuickAdd(input: string, projects: Project[], now = new Date()): Parsed {
  let text = input;
  const tokens: Parsed["tokens"] = [];
  let priority: Priority | null = null;
  let projectId: string | null = null;

  text = text.replace(/(^|\s)!(urgent|high|medium|med|low|[1-4])(?=\s|$)/i, (_, sp, p) => {
    priority = PRI[p.toLowerCase()];
    tokens.push({ kind: "priority", text: `!${p}` });
    return sp;
  });

  text = text.replace(/(^|\s)#([\w-]+)(?=\s|$)/, (m, sp, name) => {
    const proj = projects.find((p) => p.name.toLowerCase().replace(/\s+/g, "-") === name.toLowerCase() || p.name.toLowerCase().startsWith(name.toLowerCase()));
    if (!proj) return m;
    projectId = proj.id;
    tokens.push({ kind: "project", text: `#${name}` });
    return sp;
  });

  let dueAt: string | null = null;
  let hasTime = false;
  const res = chrono.parse(text, now, { forwardDate: true });
  // ignore bare small numbers / single words chrono over-matches ("may", "sat" inside words)
  const r = res.find((x) => x.text.length >= 3 && !/^\d+$/.test(x.text));
  if (r) {
    hasTime = r.start.isCertain("hour");
    const d = r.start.date();
    if (!hasTime) d.setHours(0, 0, 0, 0);
    dueAt = d.toISOString();
    tokens.push({ kind: "date", text: r.text });
    text = text.slice(0, r.index) + text.slice(r.index + r.text.length);
  }

  const title = text.replace(/\s+/g, " ").replace(/\b(on|at|by|due|for)\s*$/i, "").trim();
  return { title, dueAt, hasTime, priority, projectId, tokens };
}
