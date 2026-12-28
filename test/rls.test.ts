import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const USER_A_OWNER = "a1111111-0000-0000-0000-000000000001";
const USER_A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const USER_B_OWNER = "b1111111-0000-0000-0000-000000000001";
const OUTSIDER = "c1111111-0000-0000-0000-000000000009";

let db: PGlite;

// Run SQL as a signed-in browser user, the way Supabase does for the dashboard.
async function asUser<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    await db.exec(`select set_config('test.uid', '${userId}', true)`);
    await db.exec("set local role authenticated");
    return await fn();
  } finally {
    await db.exec("rollback");
  }
}

beforeAll(async () => {
  db = new PGlite();
  // Stand-ins for what Supabase provides.
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    -- Supabase has auth.users; migrations may reference it (0061).
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    grant usage on schema public to authenticated;
  `);
  await db.exec(readFileSync("supabase/migrations/0001_init.sql", "utf8") + readFileSync("supabase/migrations/0002_align_agent_fields.sql", "utf8") + readFileSync("supabase/migrations/0003_saas.sql", "utf8"));
  // Fixture data, written as the privileged role (like the service role).
  await db.exec(`
    insert into organizations (id, name, slug) values
      ('${ORG_A}', 'Fixture Org A', 'org-a'),
      ('${ORG_B}', 'Fixture Org B', 'org-b');
    insert into memberships values
      ('${ORG_A}', '${USER_A_OWNER}', 'owner'),
      ('${ORG_A}', '${USER_A_MEMBER}', 'member'),
      ('${ORG_B}', '${USER_B_OWNER}', 'owner');
    insert into phone_numbers (organization_id, e164) values
      ('${ORG_A}', '+15550100001'), ('${ORG_B}', '+15550100002');
    insert into receptionist_configs (organization_id, display_name, timezone) values
      ('${ORG_A}', 'Org A', 'America/Indiana/Indianapolis'),
      ('${ORG_B}', 'Org B', 'America/Indiana/Indianapolis');
    insert into knowledge_items (organization_id, question, answer, approved) values
      ('${ORG_A}', 'Where are you?', 'A secret', true),
      ('${ORG_B}', 'Where are you?', 'B secret', true);
    insert into contacts (id, organization_id, display_name) values
      ('a0000000-0000-0000-0000-0000000000c1', '${ORG_A}', 'A contact'),
      ('b0000000-0000-0000-0000-0000000000c2', '${ORG_B}', 'B contact');
    insert into routing_rules (organization_id, intent, contact_ids) values
      ('${ORG_A}', 'general', array['a0000000-0000-0000-0000-0000000000c1']::uuid[]),
      ('${ORG_B}', 'general', array['b0000000-0000-0000-0000-0000000000c2']::uuid[]);
    insert into messages (organization_id, body) values
      ('${ORG_A}', 'msg for A'), ('${ORG_B}', 'msg for B');
    insert into calls (organization_id) values ('${ORG_A}'), ('${ORG_B}');
  `);
});

const TABLES = [
  "routing_rules",
  "organizations", "memberships", "phone_numbers", "receptionist_configs",
  "knowledge_items", "contacts", "messages", "calls",
];

describe("row level security, two tenants", () => {
  it("every table in public has RLS enabled", async () => {
    const r = await db.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(r.rows).toEqual([]);
  });

  it.each(TABLES)("user A sees only org A rows in %s", async (table) => {
    const rows = await asUser(USER_A_OWNER, async () =>
      (await db.query<Record<string, string>>(`select * from ${table}`)).rows);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const org = table === "organizations" ? row.id : row.organization_id;
      expect(org).toBe(ORG_A);
    }
  });

  it.each(TABLES)("user B sees only org B rows in %s", async (table) => {
    const rows = await asUser(USER_B_OWNER, async () =>
      (await db.query<Record<string, string>>(`select * from ${table}`)).rows);
    for (const row of rows) {
      const org = table === "organizations" ? row.id : row.organization_id;
      expect(org).toBe(ORG_B);
    }
  });

  it("a signed-in user with no membership sees nothing", async () => {
    for (const table of TABLES) {
      const rows = await asUser(OUTSIDER, async () =>
        (await db.query(`select 1 from ${table}`)).rows);
      expect(rows).toEqual([]);
    }
  });

  it("no signed-in user (no uid) sees nothing", async () => {
    const rows = await asUser("", async () =>
      (await db.query("select 1 from knowledge_items")).rows);
    expect(rows).toEqual([]);
  });

  it("user A cannot insert into org B", async () => {
    await expect(asUser(USER_A_OWNER, () => db.query(
      `insert into knowledge_items (organization_id, question, answer)
       values ('${ORG_B}', 'x', 'y')`))).rejects.toThrow(/row-level security/);
  });

  it("user A cannot move a row into org B by updating organization_id", async () => {
    await expect(asUser(USER_A_OWNER, () => db.query(
      `update knowledge_items set organization_id = '${ORG_B}'
       where organization_id = '${ORG_A}'`))).rejects.toThrow(/row-level security/);
  });

  it("user A cannot update or delete org B rows (zero rows affected)", async () => {
    const upd = await asUser(USER_A_OWNER, () => db.query(
      `update knowledge_items set answer = 'hacked' where organization_id = '${ORG_B}'`));
    expect(upd.affectedRows).toBe(0);
    const del = await asUser(USER_A_OWNER, () => db.query(
      `delete from contacts where organization_id = '${ORG_B}'`));
    expect(del.affectedRows).toBe(0);
    const still = await db.query(`select answer from knowledge_items where organization_id = '${ORG_B}'`);
    expect((still.rows[0] as { answer: string }).answer).toBe("B secret");
  });

  it("a plain member can read but not change settings", async () => {
    const rows = await asUser(USER_A_MEMBER, async () =>
      (await db.query("select * from knowledge_items")).rows);
    expect(rows.length).toBe(1);
    await expect(asUser(USER_A_MEMBER, () => db.query(
      `insert into knowledge_items (organization_id, question, answer)
       values ('${ORG_A}', 'q', 'a')`))).rejects.toThrow(/row-level security/);
  });

  it("an owner can write to their own org", async () => {
    const r = await asUser(USER_A_OWNER, () => db.query(
      `insert into knowledge_items (organization_id, question, answer)
       values ('${ORG_A}', 'q', 'a') returning id`));
    expect(r.rows.length).toBe(1);
  });

  it("browser users cannot create messages, calls, memberships or numbers", async () => {
    const stmts = [
      `insert into messages (organization_id, body) values ('${ORG_A}', 'x')`,
      `insert into calls (organization_id) values ('${ORG_A}')`,
      `insert into memberships values ('${ORG_A}', '${OUTSIDER}', 'owner')`,
      `insert into phone_numbers (organization_id, e164) values ('${ORG_A}', '+15550100099')`,
    ];
    for (const s of stmts) {
      await expect(asUser(USER_A_OWNER, () => db.query(s))).rejects.toThrow();
    }
  });

  it("a member can change only the status column of a message in their org", async () => {
    const ok = await asUser(USER_A_MEMBER, () => db.query(
      `update messages set status = 'seen' where organization_id = '${ORG_A}'`));
    expect(ok.affectedRows).toBe(1);
    await expect(asUser(USER_A_MEMBER, () => db.query(
      `update messages set body = 'edited' where organization_id = '${ORG_A}'`))).rejects.toThrow();
    const other = await asUser(USER_A_MEMBER, () => db.query(
      `update messages set status = 'done' where organization_id = '${ORG_B}'`));
    expect(other.affectedRows).toBe(0);
  });

  it("the dialed number maps to exactly one organization", async () => {
    const r = await db.query<{ organization_id: string }>(
      `select organization_id from phone_numbers where e164 = '+15550100002'`);
    expect(r.rows.map((x) => x.organization_id)).toEqual([ORG_B]);
    await expect(db.query(
      `insert into phone_numbers (organization_id, e164) values ('${ORG_A}', '+15550100002')`))
      .rejects.toThrow(/unique/);
  });

  it("a routing rule cannot point at another organization's contact", async () => {
    await expect(db.query(
      `insert into routing_rules (organization_id, intent, contact_ids)
       values ('${ORG_A}', 'x', array['b0000000-0000-0000-0000-0000000000c2']::uuid[])`))
      .rejects.toThrow(/another organization/);
    await expect(asUser(USER_A_OWNER, () => db.query(
      `insert into routing_rules (organization_id, intent, contact_ids)
       values ('${ORG_A}', 'x', array['b0000000-0000-0000-0000-0000000000c2']::uuid[])`)))
      .rejects.toThrow();
  });

  // Closures and special days, and the time zone: both entered from the dashboard settings page.
  it("an owner can add and remove a closure for their own org, and only their own", async () => {
    await asUser(USER_A_OWNER, async () => {
      await db.query(
        `insert into schedule_exceptions (organization_id, on_date, label, closed, note)
         values ('${ORG_A}', '2026-12-25', '', true, 'Holiday')`);
      const mine = await db.query<{ note: string }>("select note from schedule_exceptions");
      expect(mine.rows).toEqual([{ note: "Holiday" }]);
      const gone = await db.query("delete from schedule_exceptions where on_date = '2026-12-25'");
      expect(gone.affectedRows).toBe(1);
    });
    await expect(asUser(USER_A_OWNER, () => db.query(
      `insert into schedule_exceptions (organization_id, on_date, closed) values ('${ORG_B}', '2026-12-25', true)`)))
      .rejects.toThrow();
  });

  it("a plain member cannot add a closure, and another tenant never sees it", async () => {
    await expect(asUser(USER_A_MEMBER, () => db.query(
      `insert into schedule_exceptions (organization_id, on_date, closed) values ('${ORG_A}', '2026-12-25', true)`)))
      .rejects.toThrow();
    await db.exec(`insert into schedule_exceptions (organization_id, on_date, closed, note) values ('${ORG_A}', '2026-12-26', true, 'A only')`);
    try {
      const seenByB = await asUser(USER_B_OWNER, () => db.query("select * from schedule_exceptions"));
      expect(seenByB.rows).toEqual([]);
      const seenByMember = await asUser(USER_A_MEMBER, () => db.query("select * from schedule_exceptions"));
      expect(seenByMember.rows).toHaveLength(1);
    } finally {
      await db.exec("delete from schedule_exceptions");
    }
  });

  it("an owner can change their own time zone and nobody else's", async () => {
    await asUser(USER_A_OWNER, async () => {
      const own = await db.query(`update receptionist_configs set timezone = 'America/Chicago' where organization_id = '${ORG_A}'`);
      expect(own.affectedRows).toBe(1);
      const other = await db.query(`update receptionist_configs set timezone = 'America/Chicago' where organization_id = '${ORG_B}'`);
      expect(other.affectedRows).toBe(0);
    });
    const member = await asUser(USER_A_MEMBER, () =>
      db.query(`update receptionist_configs set timezone = 'America/Chicago' where organization_id = '${ORG_A}'`));
    expect(member.affectedRows).toBe(0);
  });
});
