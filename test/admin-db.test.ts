import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const TRIAL = "aaaaaaaa-0000-0000-0000-000000000001";
const PILOT = "bbbbbbbb-0000-0000-0000-000000000002";
const PAYING = "cccccccc-0000-0000-0000-000000000003";
const MISSING = "dddddddd-0000-0000-0000-000000000004";
const OWNER = "a1111111-0000-0000-0000-000000000001";
const STAFF = "f1111111-0000-0000-0000-000000000009";
const TZ = "America/Indiana/Indianapolis";

let db: PGlite;

beforeEach(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug, created_at) values
      ('${TRIAL}', 'Trial Org', 'trial-org', now() - interval '2 days'),
      ('${PILOT}', 'Pilot Org', 'pilot-org', now() - interval '40 days'),
      ('${PAYING}', 'Paying Org', 'paying-org', now());
    insert into memberships values ('${TRIAL}', '${OWNER}', 'owner');
    insert into billing_accounts (organization_id, plan, status, trial_ends_at, trial_call_limit, stripe_subscription_id) values
      ('${TRIAL}', 'trial', 'none', now() + interval '3 days', 50, null),
      ('${PILOT}', 'pilot', 'none', null, 50, null),
      ('${PAYING}', 'trial', 'active', now() - interval '20 days', 50, 'sub_paying');
    insert into receptionist_configs (organization_id, display_name, timezone, published) values
      ('${TRIAL}', 'Trial', '${TZ}', true), ('${PILOT}', 'Pilot', '${TZ}', false);
    insert into phone_numbers (organization_id, e164) values ('${TRIAL}', '+13175550100');
    insert into calls (organization_id, started_at, duration_seconds) values
      ('${TRIAL}', now() - interval '1 hour', 120),
      ('${TRIAL}', now() - interval '1 hour', 5),
      ('${TRIAL}', now() - interval '1 hour', null),
      ('${TRIAL}', now() - interval '1 day', 15),
      ('${TRIAL}', now() - interval '60 days', 300),
      ('${PILOT}', now() - interval '1 hour', 45);
  `);
});

const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
// As the server role, committed (asServer in pg.ts always rolls back). A failure rolls back.
const server = async <T>(sql: string, params: unknown[] = []): Promise<T[]> => {
  await db.exec("begin");
  try {
    await db.exec("set local role service_role");
    const out = await rows<T>(sql, params);
    await db.exec("commit");
    return out;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
};
const audits = () => rows<{ organization_id: string; actor_user_id: string; action: string; detail: Record<string, any> }>(
  "select organization_id, actor_user_id, action, detail from audit_events order by id");
const billing = (org: string) => rows<{ plan: string; trial_ends_at: string | null; trial_call_limit: number }>(
  "select plan, trial_ends_at, trial_call_limit from billing_accounts where organization_id = $1", [org]);
const fails = async (sql: string, params: unknown[], code: string) => {
  await expect(server(sql, params)).rejects.toMatchObject({ code });
  expect(await audits()).toEqual([]);
};

describe("admin reports", () => {
  it("lists every organization with billing, number and call counts", async () => {
    const list = await server<Record<string, any>>("select * from admin_org_rows(now() - interval '30 days')");
    expect(list.map((r) => r.name)).toEqual(["Paying Org", "Trial Org", "Pilot Org"]);
    const t = list.find((r) => r.organization_id === TRIAL)!;
    expect(t).toMatchObject({ plan: "trial", billing_status: "none", e164: "+13175550100", published: true, org_status: "active" });
    expect(Number(t.calls_total)).toBe(5);
    expect(Number(t.calls_period)).toBe(4);
    expect(Number(t.seconds_period)).toBe(140);
    const p = list.find((r) => r.organization_id === PAYING)!;
    expect(Number(p.calls_total)).toBe(0);
    expect(p.e164).toBeNull();
    expect(p.published).toBe(false);
  });

  it("gives one row per day with signups and calls split like the customer overview", async () => {
    const days = await server<Record<string, any>>("select * from admin_daily(7, 15)");
    expect(days).toHaveLength(7);
    const sum = (k: string) => days.reduce((a, d) => a + Number(d[k]), 0);
    expect(sum("signups")).toBe(2); // the trial and paying orgs; the pilot is 40 days old
    expect(sum("calls")).toBe(5);
    expect(sum("answered")).toBe(3); // 120, 15 and 45 seconds
    expect(sum("hang_ups")).toBe(1);
    expect(sum("unfinished")).toBe(1);
    expect(sum("seconds")).toBe(185);
    const one = await server<Record<string, any>>(`select * from admin_daily(7, 15, '${PILOT}')`);
    expect(one.reduce((a, d) => a + Number(d.calls), 0)).toBe(1);
    expect(one.reduce((a, d) => a + Number(d.signups), 0)).toBe(0);
  });

  it("is closed to browsers, signed in or not", async () => {
    for (const fn of ["admin_org_rows(now())", "admin_daily(7, 15)"]) {
      await expect(asRole(db, OWNER, () => rows(`select * from ${fn}`))).rejects.toThrow(/permission denied/);
      await expect(asRole(db, null, () => rows(`select * from ${fn}`))).rejects.toThrow(/permission denied/);
    }
    await expect(asRole(db, OWNER, () => rows(`select admin_set_org_status('${TRIAL}', 'disabled', '${OWNER}', 'mine now')`)))
      .rejects.toThrow(/permission denied/);
    await expect(asRole(db, OWNER, () => rows(`select admin_extend_trial('${TRIAL}', 90, 0, '${OWNER}', 'free days')`)))
      .rejects.toThrow(/permission denied/);
    expect(await audits()).toEqual([]);
  });
});

describe("extend trial", () => {
  it("adds days and calls and records before and after", async () => {
    const [before] = await billing(TRIAL);
    await server(`select admin_extend_trial($1, 7, 25, $2, ' Asked by phone ')`, [TRIAL, STAFF]);
    const [after] = await billing(TRIAL);
    expect(Date.parse(after!.trial_ends_at!) - Date.parse(before!.trial_ends_at!)).toBe(7 * 86_400_000);
    expect(after!.trial_call_limit).toBe(75);
    const [a] = await audits();
    expect(a).toMatchObject({ organization_id: TRIAL, actor_user_id: STAFF, action: "admin.trial_extended" });
    expect(a!.detail).toMatchObject({ by: "platform_admin", note: "Asked by phone", days: 7, extra_calls: 25 });
    expect(a!.detail.before.trial_call_limit).toBe(50);
    expect(a!.detail.after.trial_call_limit).toBe(75);
  });

  it("starts from today when the trial already ended", async () => {
    await db.exec(`update billing_accounts set trial_ends_at = now() - interval '10 days' where organization_id = '${TRIAL}'`);
    await server(`select admin_extend_trial($1, 5, 0, $2, 'second chance')`, [TRIAL, STAFF]);
    const [after] = await billing(TRIAL);
    const days = (Date.parse(after!.trial_ends_at!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(4.9);
    expect(days).toBeLessThan(5.1);
  });

  it("refuses pilots, paying organizations, bad input and unknown organizations, changing nothing", async () => {
    const sql = "select admin_extend_trial($1, $2, $3, $4, $5)";
    await fails(sql, [PILOT, 7, 0, STAFF, "reason"], "55000");
    await fails(sql, [PAYING, 7, 0, STAFF, "reason"], "55000");
    await fails(sql, [TRIAL, 0, 0, STAFF, "reason"], "22023");
    await fails(sql, [TRIAL, 91, 0, STAFF, "reason"], "22023");
    await fails(sql, [TRIAL, 7, 1001, STAFF, "reason"], "22023");
    await fails(sql, [TRIAL, 7, 0, STAFF, "  "], "22023");
    await fails(sql, [MISSING, 7, 0, STAFF, "reason"], "P0002");
    expect((await billing(TRIAL))[0]!.trial_call_limit).toBe(50);
  });
});

describe("pilot and trial switch", () => {
  it("moves a trial to pilot and a pilot to a fresh trial", async () => {
    await server(`select admin_set_plan($1, 'pilot', null, $2, 'staff-run launch')`, [TRIAL, STAFF]);
    expect((await billing(TRIAL))[0]!.plan).toBe("pilot");
    await server(`select admin_set_plan($1, 'trial', 14, $2, 'pilot finished')`, [PILOT, STAFF]);
    const [p] = await billing(PILOT);
    expect(p!.plan).toBe("trial");
    const days = (Date.parse(p!.trial_ends_at!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(13.9);
    expect(days).toBeLessThan(14.1);
    const a = await audits();
    expect(a.map((x) => [x.organization_id, x.action])).toEqual([[TRIAL, "admin.plan_changed"], [PILOT, "admin.plan_changed"]]);
    expect(a[0]!.detail).toMatchObject({ before: { plan: "trial" }, after: { plan: "pilot" }, note: "staff-run launch" });
  });

  it("never changes an organization with a subscription in force, or to the same plan", async () => {
    const sql = "select admin_set_plan($1, $2, $3, $4, $5)";
    await fails(sql, [PAYING, "pilot", null, STAFF, "reason"], "55000");
    await fails(sql, [PILOT, "pilot", null, STAFF, "reason"], "55000");
    await fails(sql, [PILOT, "standard", null, STAFF, "reason"], "22023");
    await fails(sql, [PILOT, "trial", 0, STAFF, "reason"], "22023");
    await fails(sql, [MISSING, "pilot", null, STAFF, "reason"], "P0002");
  });
});

describe("suspend and reactivate", () => {
  it("suspends and reactivates with an audit event each time", async () => {
    await server(`select admin_set_org_status($1, 'disabled', $2, 'unpaid invoice')`, [TRIAL, STAFF]);
    expect(await rows("select status from organizations where id = $1", [TRIAL])).toEqual([{ status: "disabled" }]);
    await server(`select admin_set_org_status($1, 'active', $2, 'paid')`, [TRIAL, STAFF]);
    expect(await rows("select status from organizations where id = $1", [TRIAL])).toEqual([{ status: "active" }]);
    const a = await audits();
    expect(a.map((x) => x.action)).toEqual(["admin.organization_suspended", "admin.organization_reactivated"]);
    expect(a[0]!.detail).toMatchObject({ before: { status: "active" }, after: { status: "disabled" }, note: "unpaid invoice" });
  });

  it("refuses a no-op, an unknown status or organization", async () => {
    const sql = "select admin_set_org_status($1, $2, $3, $4)";
    await fails(sql, [TRIAL, "active", STAFF, "reason"], "55000");
    await fails(sql, [TRIAL, "deleted", STAFF, "reason"], "22023");
    await fails(sql, [MISSING, "disabled", STAFF, "reason"], "P0002");
  });

  it("the organization's own owner still cannot change its status or billing directly", async () => {
    await expect(asRole(db, OWNER, () => rows(`update organizations set status = 'active' where id = '${TRIAL}'`)))
      .rejects.toThrow(/permission denied/);
    await expect(asRole(db, OWNER, () => rows(`update billing_accounts set plan = 'pilot' where organization_id = '${TRIAL}'`)))
      .rejects.toThrow(/permission denied/);
  });
});
