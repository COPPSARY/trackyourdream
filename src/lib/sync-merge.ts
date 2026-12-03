/**
 * The rules for keeping a device and the account in step. `seen` remembers a fingerprint of what both sides last
 * agreed on, which tells an edit made here apart from one made elsewhere, including deletions made offline.
 */
export type Data = Record<string, unknown>;
/** "kind/id" → the object */
export type Records = Map<string, Data>;
export type Seen = Record<string, string>;
export type Row = { kind: string; id: string; data: Data | null; deleted: boolean };

// the database reorders keys, so fingerprints must not depend on their order
const sorted = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(sorted)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted((v as Data)[k])]))
  : v;

export function fingerprint(v: unknown) {
  const s = JSON.stringify(sorted(JSON.parse(JSON.stringify(v))));
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return `${s.length.toString(36)}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

/** Folds rows from the account into what's on the device. */
export function merge(local: Records, seen: Seen, rows: Row[]) {
  const next: Records = new Map(local);
  const agreed: Seen = { ...seen };
  for (const row of rows) {
    const key = `${row.kind}/${row.id}`;
    const mine = next.get(key);
    const theirs = row.deleted || !row.data ? undefined : row.data;
    const m = mine && fingerprint(mine);
    const t = theirs && fingerprint(theirs);
    const base = seen[key];
    const remember = () => { if (t) agreed[key] = t; else delete agreed[key]; };
    if (m === t) { remember(); continue; }
    if (t === base) continue; // only this device changed it: leave it to be sent

    let takeTheirs = m === base;
    if (!takeTheirs) {
      // changed on both sides: an edit beats a deletion, then the later edit wins
      if (!theirs) takeTheirs = false;
      else if (!mine) takeTheirs = true;
      else if (typeof mine.updatedAt === "string" && typeof theirs.updatedAt === "string") takeTheirs = theirs.updatedAt > mine.updatedAt;
      else takeTheirs = base === undefined; // a device joining the account adopts its settings
    }
    if (takeTheirs) { if (theirs) next.set(key, theirs); else next.delete(key); }
    remember();
  }
  return { records: next, seen: agreed };
}

/** What this device has that the account doesn't yet. */
export function changes(local: Records, seen: Seen) {
  const out: (Row & { key: string; print: string | null })[] = [];
  const row = (key: string, data: Data | null) => {
    const slash = key.indexOf("/");
    out.push({ key, kind: key.slice(0, slash), id: key.slice(slash + 1), data, deleted: !data, print: data && fingerprint(data) });
  };
  for (const [key, data] of local) if (fingerprint(data) !== seen[key]) row(key, data);
  for (const key of Object.keys(seen)) if (!local.has(key)) row(key, null);
  return out;
}
