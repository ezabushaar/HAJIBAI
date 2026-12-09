import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const USER_A_OWNER = "a1111111-0000-0000-0000-000000000001";
const USER_A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const USER_B_OWNER = "b1111111-0000-0000-0000-000000000001";
const NEW_USER = "d1111111-0000-0000-0000-000000000004";
const TZ = "America/Indiana/Indianapolis";

let db: PGlite;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values
      ('${ORG_A}', 'Fixture Org A', 'org-a'), ('${ORG_B}', 'Fixture Org B', 'org-b');
    insert into memberships values
      ('${ORG_A}', '${USER_A_OWNER}', 'owner'),
      ('${ORG_A}', '${USER_A_MEMBER}', 'member'),
      ('${ORG_B}', '${USER_B_OWNER}', 'owner');
    insert into billing_accounts (organization_id, status, stripe_customer_id) values
      ('${ORG_A}', 'active', 'cus_a'), ('${ORG_B}', 'canceled', 'cus_b');
    insert into number_orders (organization_id, e164, status) values
      ('${ORG_A}', '+15550100001', 'active'), ('${ORG_B}', '+15550100002', 'active');
    insert into receptionist_configs (organization_id, display_name, timezone) values
      ('${ORG_A}', 'Org A', '${TZ}'), ('${ORG_B}', 'Org B', '${TZ}');
    insert into audit_events (organization_id, action) values
      ('${ORG_A}', 'fixture.a'), ('${ORG_B}', 'fixture.b');
    insert into stripe_events (id, type) values ('evt_1', 'x');
  `);
});

const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T> => {
  const rows = await q<T>(sql, params);
  if (!rows[0]) throw new Error("expected a row");
  return rows[0];
};

describe("self-serve signup", () => {
  it("creates the organization, owner membership, billing row and draft settings", async () => {
    await asRole(db, NEW_USER, async () => {
      const { id } = await one<{ id: string }>(
        `select create_organization('  Al Noor Clinic ', 'clinic', '${TZ}') as id`);
      expect(await q("select id from organizations")).toHaveLength(1);
      const org = await one<{ id: string; name: string; slug: string; business_type: string }>("select * from organizations");
      expect(org.id).toBe(id);
      expect(org.name).toBe("Al Noor Clinic");
      expect(org.slug).toMatch(/^al-noor-clinic-[0-9a-f]{8}$/);
      expect(org.business_type).toBe("clinic");
      expect(await q("select role from memberships")).toEqual([{ role: "owner" }]);
      expect(await q("select plan, status from billing_accounts")).toEqual([{ plan: "trial", status: "none" }]);
      expect(await q("select published, timezone from receptionist_configs")).toEqual([{ published: false, timezone: TZ }]);
      expect(await q(`select action from org_activity('${id}'::uuid, null, 50)`)).toEqual([{ action: "organization.created" }]);
    });
  });

  it("gives a usable slug to a name with no latin letters", async () => {
    await asRole(db, NEW_USER, async () => {
      await q(`select create_organization('مسجد النور', 'masjid', '${TZ}')`);
      const { slug } = await one<{ slug: string }>("select slug from organizations");
      expect(slug).toMatch(/^org-[0-9a-f]{8}$/);
    });
  });

  it("refuses a second organization for the same account", async () => {
    await expect(asRole(db, USER_A_OWNER, () =>
      q(`select create_organization('Another', 'other', '${TZ}')`))).rejects.toThrow(/already belongs/);
  });

  it.each([
    ["x", "other", TZ, /2 to 80/],
    ["Good name", "other", "Mars/Olympus", /unknown timezone/],
    ["Good name", "casino", TZ, /business_type/],
  ])("rejects bad input %s %s %s", async (name, type, tz, message) => {
    await expect(asRole(db, NEW_USER, () =>
      q("select create_organization($1, $2, $3)", [name, type, tz]))).rejects.toThrow(message);
  });

  it("is closed to visitors who are not signed in", async () => {
    await expect(asRole(db, null, () =>
      q(`select create_organization('Anon Org', 'other', '${TZ}')`))).rejects.toThrow(/permission denied/);
  });
});

describe("server-only tables", () => {
  it("every table in public has row level security on", async () => {
    const rows = await q(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(rows).toEqual([]);
  });

  it.each([
    ["billing_accounts", `insert into billing_accounts (organization_id, plan) values ('${ORG_A}', 'pilot')`],
    ["billing_accounts", `update billing_accounts set status = 'active', plan = 'pilot'`],
    ["number_orders", `insert into number_orders (organization_id, e164) values ('${ORG_A}', '+15550100009')`],
    ["phone_numbers", `insert into phone_numbers (organization_id, e164) values ('${ORG_A}', '+15550100009')`],
    ["audit_events", `insert into audit_events (organization_id, action) values ('${ORG_A}', 'forged')`],
    ["audit_events", `delete from audit_events`],
    ["organizations", `update organizations set status = 'active'`],
    ["memberships", `insert into memberships values ('${ORG_B}', '${USER_A_OWNER}', 'owner')`],
  ])("an owner cannot write %s from the browser", async (_table, sql) => {
    await expect(asRole(db, USER_A_OWNER, () => q(sql))).rejects.toThrow(/permission denied/);
  });

  it.each(["stripe_events", "rate_limits"])("%s cannot even be read from the browser", async (table) => {
    await expect(asRole(db, USER_A_OWNER, () => q(`select * from ${table}`))).rejects.toThrow(/permission denied/);
  });

  it.each(["billing_accounts", "number_orders"])("user A sees only org A rows in %s", async (table) => {
    const rows = await asRole(db, USER_A_OWNER, () => q<{ organization_id: string }>(`select * from ${table}`));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.organization_id).toBe(ORG_A);
  });

  it("owners read their own organization's activity only, and never the raw audit table", async () => {
    const rows = await asRole(db, USER_A_OWNER, () => q<{ action: string }>(`select action from org_activity('${ORG_A}'::uuid, null, 50)`));
    expect(rows.length).toBeGreaterThan(0);
    await expect(asRole(db, USER_A_OWNER, () => q(`select * from org_activity('${ORG_B}'::uuid, null, 50)`))).rejects.toThrow(/not allowed/);
    await expect(asRole(db, USER_A_OWNER, () => q("select * from audit_events"))).rejects.toThrow(/permission denied/);
  });

  it("a plain member does not see the audit trail", async () => {
    await expect(asRole(db, USER_A_MEMBER, () => q(`select * from org_activity('${ORG_A}'::uuid, null, 50)`))).rejects.toThrow(/not allowed/);
  });

  it("allows only one live number order per organization", async () => {
    await expect(q(`insert into number_orders (organization_id, e164) values ('${ORG_A}', '+15550100003')`))
      .rejects.toThrow(/number_orders_one_live/);
    await db.exec("begin");
    try {
      await q(`insert into number_orders (organization_id, e164, status) values ('${ORG_A}', '+15550100003', 'failed')`);
      await q(`update number_orders set status = 'failed' where organization_id = '${ORG_A}' and status = 'active'`);
      await q(`insert into number_orders (organization_id, e164) values ('${ORG_A}', '+15550100004')`);
    } finally {
      await db.exec("rollback");
    }
  });
});

describe("rate limit", () => {
  it("allows up to the limit, then refuses, per user", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      const results: boolean[] = [];
      for (let i = 0; i < 6; i++) {
        results.push((await one<{ ok: boolean }>("select rate_limit_hit('number_purchase') as ok")).ok);
      }
      expect(results).toEqual([true, true, true, true, true, false]);
      await db.exec(`select set_config('test.uid', '${USER_B_OWNER}', true)`);
      expect((await one<{ ok: boolean }>("select rate_limit_hit('number_purchase') as ok")).ok).toBe(true);
    });
  });

  it("refuses unknown actions and visitors", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      expect((await one<{ ok: boolean }>("select rate_limit_hit('anything_else') as ok")).ok).toBe(false);
    });
    await expect(asRole(db, null, () => q("select rate_limit_hit('checkout')"))).rejects.toThrow(/permission denied/);
  });
});

describe("audit trail", () => {
  it("records going live and going offline with the acting user", async () => {
    await asRole(db, USER_A_OWNER, async () => {
      await q("update receptionist_configs set published = true");
      await q("update receptionist_configs set greeting = 'hello'");
      await q("update receptionist_configs set published = false");
      const rows = await q<{ action: string; actor_user_id: string }>(
        `select action, actor_user_id from org_activity('${ORG_A}'::uuid, null, 50) where action like 'receptionist.%' order by id`);
      expect(rows).toEqual([
        { action: "receptionist.published", actor_user_id: USER_A_OWNER },
        { action: "receptionist.unpublished", actor_user_id: USER_A_OWNER },
      ]);
    });
  });
});

describe("server role (voice agent and website server code)", () => {
  it.each([
    `insert into number_orders (organization_id, e164, status) values ('${ORG_A}', '+15550100009', 'failed')`,
    `update number_orders set status = 'failed' where organization_id = '${ORG_A}'`,
    `update billing_accounts set status = 'past_due' where organization_id = '${ORG_A}'`,
    `insert into stripe_events (id, type) values ('evt_2', 'x') on conflict (id) do nothing`,
    `insert into audit_events (organization_id, action) values ('${ORG_A}', 'number.activated')`,
    `insert into phone_numbers (organization_id, e164, twilio_sid, source) values ('${ORG_A}', '+15550100009', 'PN1', 'self_serve')`,
    `insert into messages (organization_id, body) values ('${ORG_A}', 'call me back')`,
    `insert into transfer_attempts (organization_id, status) values ('${ORG_A}', 'not_attempted')`,
    `insert into calls (organization_id) values ('${ORG_A}')`,
    `update calls set outcome = 'completed' where organization_id = '${ORG_A}'`,
    `select * from organizations, memberships, receptionist_configs, knowledge_items, hours_windows, contacts, routing_rules, schedule_exceptions limit 1`,
  ])("can %s", async (sql) => {
    await asServer(db, () => q(sql));
  });

  it("reads across organizations, which is why every server query names its organization", async () => {
    expect(await asServer(db, () => q("select organization_id from billing_accounts"))).toHaveLength(2);
  });

  it.each([
    "delete from organizations",
    `update organizations set status = 'disabled'`,
    `insert into memberships values ('${ORG_B}', '${USER_A_OWNER}', 'owner')`,
    "delete from memberships",
    `update knowledge_items set approved = true`,
    `update receptionist_configs set published = true`,
    "delete from phone_numbers",
    "delete from audit_events",
    "truncate messages",
  ])("cannot %s", async (sql) => {
    await expect(asServer(db, () => q(sql))).rejects.toThrow(/permission denied/);
  });
});

describe("no role but the owner can truncate or attach triggers", () => {
  it("holds for every table and every API role", async () => {
    const rows = await q(
      `select r.rolname, c.relname, p.priv
       from pg_class c join pg_namespace n on n.oid = c.relnamespace,
            (values ('anon'), ('authenticated'), ('service_role')) as r(rolname),
            (values ('truncate'), ('references'), ('trigger')) as p(priv)
       where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege(r.rolname, c.oid, p.priv)`);
    expect(rows).toEqual([]);
  });

  it("a signed-in user cannot empty a table", async () => {
    await expect(asRole(db, USER_A_OWNER, () => q("truncate routing_rules"))).rejects.toThrow(/permission denied/);
  });

  it("tables created later start closed to browser roles and read-only for the server", async () => {
    await db.exec("begin");
    try {
      await db.exec("create table later_table (id int)");
      const [row] = await q<Record<string, boolean>>(
        `select has_table_privilege('authenticated', 'later_table', 'truncate') as user_truncate,
                has_table_privilege('anon', 'later_table', 'select') as anon_select,
                has_table_privilege('service_role', 'later_table', 'select') as server_select,
                has_table_privilege('service_role', 'later_table', 'insert') as server_insert,
                has_table_privilege('service_role', 'later_table', 'truncate') as server_truncate`);
      expect(row).toEqual({ user_truncate: false, anon_select: false, server_select: true, server_insert: false, server_truncate: false });
    } finally {
      await db.exec("rollback");
    }
  });
});
