// Applies every file in supabase/migrations/ once, in order, each in its own transaction.
// Usage: put DATABASE_URL in .env.local, then `npm run db:migrate`.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Add it to .env.local (Supabase → Project Settings → Database → Connection string → URI).");
  process.exit(1);
}

const dir = path.resolve("supabase/migrations");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });

try {
  await client.connect();
  await client.query("create table if not exists public._migrations (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await client.query("select name from public._migrations")).rows.map((r) => r.name));

  for (const f of files) {
    if (done.has(f)) { console.log(`skip   ${f} (already applied)`); continue; }
    console.log(`apply  ${f}`);
    await client.query("begin");
    try {
      await client.query(fs.readFileSync(path.join(dir, f), "utf8"));
      await client.query("insert into public._migrations (name) values ($1)", [f]);
      await client.query("commit");
    } catch (e) {
      await client.query("rollback");
      throw e;
    }
  }

  const { rows } = await client.query(
    "select c.relname as table, c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname <> '_migrations' order by 1",
  );
  console.log("\nTables in public:");
  for (const r of rows) console.log(`  ${r.rls ? "RLS on " : "RLS OFF"}  ${r.table}`);
} catch (e) {
  console.error("\nMigration failed:", e.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
