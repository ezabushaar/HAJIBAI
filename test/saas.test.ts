import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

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
      expect(await q("select plan, status from billing_accounts")).toEqual([{ plan: "standard", status: "none" }]);
      expect(await q("select published, timezone from receptionist_configs")).toEqual([{ published: false, timezone: TZ }]);
      expect(await q("select action from audit_events")).toEqual([{ action: "organization.created" }]);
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

  it.each(["billing_accounts", "number_orders", "audit_events"])("user A sees only org A rows in %s", async (table) => {
    const rows = await asRole(db, USER_A_OWNER, () => q<{ organization_id: string }>(`select * from ${table}`));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(row.organization_id).toBe(ORG_A);
  });

  it("a plain member does not see the audit trail", async () => {
    expect(await asRole(db, USER_A_MEMBER, () => q("select * from audit_events"))).toEqual([]);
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
        "select action, actor_user_id from audit_events where action like 'receptionist.%' order by id");
      expect(rows).toEqual([
        { action: "receptionist.published", actor_user_id: USER_A_OWNER },
        { action: "receptionist.unpublished", actor_user_id: USER_A_OWNER },
      ]);
    });
  });
});
