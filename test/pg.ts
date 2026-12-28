import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

// In-process Postgres with stand-ins for what Supabase provides, then every migration in order.
export async function makeDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    -- The live project hands these out on every new table. Reproduced here so the tests prove
    -- the migrations take them away again.
    alter default privileges in schema public
      grant truncate, references, trigger on tables to anon, authenticated, service_role;
    create schema auth;
    -- Supabase has auth.users; migrations may reference it (0061).
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to anon, authenticated, service_role;
  `);
  const dir = "supabase/migrations";
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(`${dir}/${file}`, "utf8"));
  }
  return db;
}

// Run SQL as a signed-in browser user (or anon when userId is null). Always rolled back.
export async function asRole<T>(db: PGlite, userId: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    await db.exec(`select set_config('test.uid', '${userId ?? ""}', true)`);
    await db.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    return await fn();
  } finally {
    await db.exec("rollback");
  }
}

// Run SQL the way the server does: the service role, which bypasses row level security.
export async function asServer<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    await db.exec("set local role service_role");
    return await fn();
  } finally {
    await db.exec("rollback");
  }
}
