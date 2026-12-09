import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { makeDb } from "./pg.js";

// Runs every migration, then checks the rules that keep one customer's data away from another's.
// A new table that forgets them fails here before it reaches the live database.
let db: PGlite;
const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;

beforeAll(async () => {
  db = await makeDb();
});

describe("row level security on every table", () => {
  it("is switched on for every table in the public schema", async () => {
    const off = await rows<{ relname: string }>(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity order by 1`);
    expect(off.map((r) => r.relname)).toEqual([]);
  });

  it("gives signed-out visitors no table access at all", async () => {
    const grants = await rows<{ table_name: string; privilege_type: string }>(`
      select table_name, privilege_type from information_schema.role_table_grants
      where grantee = 'anon' and table_schema = 'public' order by 1, 2`);
    expect(grants).toEqual([]);
  });

  it("limits every signed-in policy on a tenant table to the user's own organizations", async () => {
    const loose = await rows<{ tablename: string; policyname: string }>(`
      select p.tablename, p.policyname
      from pg_policies p
      join information_schema.columns c on c.table_schema = p.schemaname and c.table_name = p.tablename and c.column_name = 'organization_id'
      where p.schemaname = 'public' and 'authenticated' = any(p.roles)
        and coalesce(p.qual, '') || coalesce(p.with_check, '') not similar to '%(member_org_ids|admin_org_ids|owner_org_ids|auth.uid)%'
      order by 1, 2`);
    expect(loose).toEqual([]);
  });

  it("lets only the server role run the admin functions", async () => {
    const open = await rows<{ proname: string }>(`
      select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname like 'admin\\_%'
        and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))
      order by 1`);
    expect(open.map((r) => r.proname)).toEqual([]);
  });
});
