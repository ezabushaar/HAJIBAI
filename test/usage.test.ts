import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

// Minutes used per organization per period, the 80% and 100% notices, the behavior at the limit,
// and the admin controls. Everything runs against the real migrations in PGlite.

const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";
const OWNER_A = "a1111111-0000-0000-0000-000000000001";
const OWNER_B = "b1111111-0000-0000-0000-000000000002";
const STAFF = "f1111111-0000-0000-0000-000000000009";
const TZ = "America/Indiana/Indianapolis";

let db: PGlite;

const rows = async <T = Record<string, any>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
// As the server role, committed. A failure rolls back.
const server = async <T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> => {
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
const usage = async (org: string, at?: string) =>
  (await rows(`select * from private.compute_usage($1, ${at ? "$2::timestamptz" : "now()"})`, at ? [org, at] : [org]))[0]!;
const events = (org?: string) =>
  rows<{ organization_id: string; threshold: number; allowance_minutes: number }>(
    `select organization_id, threshold, allowance_minutes from usage_events ${org ? "where organization_id = $1" : ""} order by id`,
    org ? [org] : [],
  );
// A finished call the way the agent writes it: insert at the start, then set the length at the end.
const finishedCall = async (org: string, startedAgo: string, seconds: number) => {
  const [c] = await server<{ id: string }>(
    `insert into calls (organization_id, started_at) values ($1, now() - $2::interval) returning id`,
    [org, startedAgo],
  );
  await server(`update calls set duration_seconds = $1::int, ended_at = started_at + make_interval(secs => $1::int) where id = $2`, [seconds, c!.id]);
};

beforeEach(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug, created_at) values
      ('${A}', 'Org A', 'org-a', now() - interval '300 days'),
      ('${B}', 'Org B', 'org-b', now() - interval '20 days');
    insert into memberships values ('${A}', '${OWNER_A}', 'owner'), ('${B}', '${OWNER_B}', 'owner');
    insert into billing_accounts (organization_id, plan, status, trial_ends_at, current_period_end) values
      ('${A}', 'standard', 'active', null, now() + interval '10 days'),
      ('${B}', 'trial', 'none', now() + interval '10 days', null);
    insert into receptionist_configs (organization_id, display_name, timezone, published) values
      ('${A}', 'A', '${TZ}', true), ('${B}', 'B', '${TZ}', true);
  `);
});

describe("usage period", () => {
  const period = async (anchor: string, now: string) =>
    (await rows<{ period_start: Date; period_end: Date }>("select * from private.usage_period($1, $2)", [anchor, now]))[0]!;

  it("is the month that contains now, counted from the anchor day", async () => {
    const p = await period("2026-12-20T00:00:00Z", "2026-12-09T12:00:00Z");
    expect(p.period_start.toISOString()).toBe("2026-11-20T00:00:00.000Z");
    expect(p.period_end.toISOString()).toBe("2026-12-20T00:00:00.000Z");
  });

  it("starts a new period exactly at the boundary", async () => {
    const p = await period("2026-01-15T00:00:00Z", "2026-03-15T00:00:00Z");
    expect(p.period_start.toISOString()).toBe("2026-03-15T00:00:00.000Z");
    expect(p.period_end.toISOString()).toBe("2026-04-15T00:00:00.000Z");
  });

  it("keeps the anchor day at month ends (31st to 28th and back)", async () => {
    const feb = await period("2026-01-31T10:00:00Z", "2026-03-01T00:00:00Z");
    expect(feb.period_start.toISOString()).toBe("2026-02-28T10:00:00.000Z");
    expect(feb.period_end.toISOString()).toBe("2026-03-31T10:00:00.000Z");
  });
});

describe("minutes used", () => {
  // Fixed dates here, so the boundaries are exact.
  beforeEach(async () => {
    await db.exec(`update billing_accounts set current_period_end = '2026-12-20T00:00:00Z' where organization_id = '${A}';
                   update organizations set created_at = '2026-03-15T00:00:00Z' where id = '${B}'`);
  });

  it("counts finished calls in the current period only, clipped at the period boundary", async () => {
    // A's period: 2026-11-20 to 2026-12-20 (anchored on its Stripe period end).
    await db.exec(`
      insert into calls (organization_id, started_at, duration_seconds) values
        ('${A}', '2026-11-25T10:00:00Z', 120),
        ('${A}', '2026-11-19T23:59:00Z', 180),  -- 120 of its 180 seconds fall in this period
        ('${A}', '2026-11-10T10:00:00Z', 600),  -- last period
        ('${A}', '2026-12-08T10:00:00Z', null); -- no length yet: not counted, reported apart
    `);
    const u = await usage(A, "2026-12-09T12:00:00Z");
    expect(new Date(u.period_start).toISOString()).toBe("2026-11-20T00:00:00.000Z");
    expect(Number(u.used_seconds)).toBe(240);
    expect(Number(u.unfinished_calls)).toBe(1);
  });

  it("calls under 10 seconds are free", async () => {
    await db.exec(`
      insert into calls (organization_id, started_at, duration_seconds) values
        ('${A}', '2026-11-25T10:00:00Z', 9),
        ('${A}', '2026-11-25T11:00:00Z', 10),
        ('${A}', '2026-11-25T12:00:00Z', 3);
    `);
    const u = await usage(A, "2026-12-09T12:00:00Z");
    // One counted call, and every counted call uses at least 3 minutes of the meter (sold by the call).
    expect(Number(u.used_seconds)).toBe(180);
  });

  it("sold by the call: a month counts the larger of calls x 3 minutes and its real minutes", async () => {
    await db.exec(`
      insert into calls (organization_id, started_at, duration_seconds) values
        ('${A}', '2026-11-25T10:00:00Z', 60), ('${A}', '2026-11-25T11:00:00Z', 60);
    `);
    expect(Number((await usage(A, "2026-12-09T12:00:00Z")).used_seconds)).toBe(360);
    await db.exec(`insert into calls (organization_id, started_at, duration_seconds) values ('${A}', '2026-11-26T10:00:00Z', 900)`);
    // 3 calls but 17 real minutes: the minutes win, so long calls use more of the allowance.
    expect(Number((await usage(A, "2026-12-09T12:00:00Z")).used_seconds)).toBe(1020);
  });
  it("a call that runs past the end of the period counts only up to the boundary", async () => {
    await db.exec(`insert into calls (organization_id, started_at, duration_seconds) values ('${A}', '2026-12-19T23:58:00Z', 300)`);
    expect(Number((await usage(A, "2026-12-19T23:59:59Z")).used_seconds)).toBe(180);
    // In the next period the other 180 seconds count (the call itself belongs to the first period).
    expect(Number((await usage(A, "2026-12-21T00:00:00Z")).used_seconds)).toBe(180);
  });

  it("an organization without a Stripe period is counted from its signup day", async () => {
    await db.exec(`insert into calls (organization_id, started_at, duration_seconds) values ('${B}', '2026-12-14T10:00:00Z', 90)`);
    const u = await usage(B, "2026-12-14T12:00:00Z");
    expect(new Date(u.period_start).toISOString()).toBe("2026-11-15T00:00:00.000Z");
    expect(Number(u.used_seconds)).toBe(180);
  });

  it("never counts another organization's calls", async () => {
    await db.exec(`
      insert into calls (organization_id, started_at, duration_seconds) values
        ('${A}', '2026-12-01T10:00:00Z', 100), ('${B}', '2026-12-01T10:00:00Z', 5000);
    `);
    expect(Number((await usage(A, "2026-12-09T12:00:00Z")).used_seconds)).toBe(180);
  });
});

describe("allowance and state", () => {
  it("has no cap until the owner sets a number for the plan", async () => {
    const u = await usage(A);
    expect(u.allowance_minutes).toBeNull();
    expect(u.allowance_source).toBe("none");
    expect(u.state).toBe("no_cap");
    expect(u.at_limit).toBe("limited");
  });

  it("a paying organization uses the standard allowance, whatever its plan column says", async () => {
    await db.exec(`update usage_allowances set included_minutes = 100 where plan = 'standard';
                   update usage_allowances set included_minutes = 5 where plan = 'trial';
                   update billing_accounts set plan = 'trial' where organization_id = '${A}'`);
    const u = await usage(A);
    expect(u.allowance_minutes).toBe(100);
    expect(u.allowance_source).toBe("plan");
  });

  it("goes ok, warning at 80%, over at 100%", async () => {
    await db.exec(`update usage_allowances set included_minutes = 10 where plan = 'standard'`);
    await db.exec(`insert into calls (organization_id, started_at, duration_seconds) values ('${A}', now() - interval '1 hour', 470)`);
    expect((await usage(A)).state).toBe("ok");
    await db.exec(`insert into calls (organization_id, started_at, duration_seconds) values ('${A}', now() - interval '1 hour', 10)`);
    expect((await usage(A)).state).toBe("warning");
    await db.exec(`insert into calls (organization_id, started_at, duration_seconds) values ('${A}', now() - interval '1 hour', 120)`);
    expect((await usage(A)).state).toBe("over");
  });

  it("a per-organization cap set by staff wins over the plan", async () => {
    await db.exec(`update usage_allowances set included_minutes = 10 where plan = 'standard';
                   insert into usage_settings (organization_id, minutes_override) values ('${A}', 50)`);
    const u = await usage(A);
    expect(u.allowance_minutes).toBe(50);
    expect(u.allowance_source).toBe("override");
  });
});

describe("80% and 100% notices", () => {
  beforeEach(async () => {
    await db.exec(`update usage_allowances set included_minutes = 10 where plan = 'standard'`);
  });

  it("are recorded when a finished call crosses them, once each per period", async () => {
    await finishedCall(A, "3 hours", 300); // 5 of 10 minutes
    expect(await events()).toEqual([]);
    await finishedCall(A, "2 hours", 200); // 500 s, 83%
    expect((await events()).map((e) => e.threshold)).toEqual([80]);
    await finishedCall(A, "90 minutes", 10); // still between 80% and 100%
    expect((await events()).map((e) => e.threshold)).toEqual([80]);
    await finishedCall(A, "1 hour", 120); // over
    await finishedCall(A, "30 minutes", 120); // still over
    expect((await events()).map((e) => e.threshold)).toEqual([80, 100]);
  });

  it("a call that jumps straight past 100% records both", async () => {
    await finishedCall(A, "1 hour", 900);
    expect((await events()).map((e) => e.threshold)).toEqual([80, 100]);
  });

  it("are queued for the notification sender with no sent time", async () => {
    await finishedCall(A, "1 hour", 900);
    const [e] = await rows("select notified_at, period_start, period_end, used_seconds from usage_events limit 1");
    expect(e!.notified_at).toBeNull();
    expect(Number(e!.used_seconds)).toBe(900);
    // The sender (server role) may mark a notice sent, and nothing else.
    await server("update usage_events set notified_at = now()");
    await expect(server("update usage_events set threshold = 80")).rejects.toThrow(/permission denied/);
  });

  it("fire again for a new allowance after staff raise the cap", async () => {
    await finishedCall(A, "1 hour", 900);
    await server("select admin_set_usage($1, 30, 'limited', $2, 'raised for busy week')", [A, STAFF]);
    expect((await usage(A)).state).toBe("ok");
    await finishedCall(A, "30 minutes", 600); // 1500 s of 1800: 83%
    expect((await events()).map((e) => [e.threshold, e.allowance_minutes])).toEqual([[80, 10], [100, 10], [80, 30]]);
  });

  it("are never recorded without an allowance", async () => {
    await db.exec(`update usage_allowances set included_minutes = null`);
    await finishedCall(A, "1 hour", 9000);
    expect(await events()).toEqual([]);
  });

  it("a broken threshold check never stops the call record from saving", async () => {
    await db.exec(`alter table usage_events add constraint broken check (threshold < 0)`);
    await finishedCall(A, "1 hour", 900);
    const [c] = await rows<{ duration_seconds: number }>("select duration_seconds from calls where organization_id = $1", [A]);
    expect(c!.duration_seconds).toBe(900);
  });
});

describe("tenant isolation", () => {
  beforeEach(async () => {
    await db.exec(`update usage_allowances set included_minutes = 10 where plan in ('standard', 'trial')`);
    await finishedCall(A, "1 hour", 900);
    await finishedCall(B, "1 hour", 30);
  });

  it("a member reads their own organization's usage", async () => {
    const u = await asRole(db, OWNER_A, () => rows("select * from org_usage($1)", [A]));
    expect(Number(u[0]!.used_seconds)).toBe(900);
    expect(u[0]!.state).toBe("over");
  });

  it("a member cannot read another organization's usage", async () => {
    await expect(asRole(db, OWNER_B, () => rows("select * from org_usage($1)", [A]))).rejects.toThrow(/not a member/);
    await expect(asRole(db, null, () => rows("select * from org_usage($1)", [A]))).rejects.toThrow();
  });

  it("notices are visible only to their own organization", async () => {
    const seenByB = await asRole(db, OWNER_B, () => rows("select organization_id from usage_events"));
    expect(seenByB).toEqual([]);
    const seenByA = await asRole(db, OWNER_A, () => rows("select organization_id from usage_events"));
    expect(seenByA.length).toBe(2);
    expect(seenByA.every((r) => r.organization_id === A)).toBe(true);
  });

  it("browsers cannot write notices, settings or allowances, or call the server functions", async () => {
    for (const sql of [
      `insert into usage_events (organization_id, period_start, period_end, threshold, allowance_minutes, used_seconds) values ('${A}', now(), now(), 80, 1, 1)`,
      `delete from usage_events`,
      `insert into usage_settings (organization_id, minutes_override) values ('${A}', 99999)`,
      `update usage_allowances set included_minutes = 99999`,
      `select * from usage_check('${A}')`,
      `select * from admin_usage_rows()`,
      `select admin_set_usage('${A}', 99999, 'continue', '${OWNER_A}', 'please')`,
      `select admin_set_plan_minutes('standard', 99999, '${OWNER_A}', 'please')`,
    ]) {
      await expect(asRole(db, OWNER_A, () => rows(sql)), sql).rejects.toThrow(/permission denied/);
    }
  });

  it("the server check is for one organization at a time", async () => {
    const [a] = await server("select * from usage_check($1)", [A]);
    const [b] = await server("select * from usage_check($1)", [B]);
    expect(Number(a!.used_seconds)).toBe(900);
    expect(Number(b!.used_seconds)).toBe(180);
  });
});

describe("staff controls", () => {
  const audits = () => rows<{ organization_id: string | null; action: string; detail: Record<string, any> }>(
    "select organization_id, action, detail from audit_events order by id");

  it("raise a customer's cap and choose the behavior at the limit, with an audit event", async () => {
    await server("select admin_set_usage($1, 500, 'continue', $2, 'big launch week')", [A, STAFF]);
    const u = await usage(A);
    expect(u).toMatchObject({ allowance_minutes: 500, allowance_source: "override", at_limit: "continue" });
    const [a] = await audits();
    expect(a).toMatchObject({ organization_id: A, action: "admin.usage_changed" });
    expect(a!.detail.before).toEqual({ minutes_override: null, at_limit: "limited" });
    expect(a!.detail.after).toEqual({ minutes_override: 500, at_limit: "continue" });
    expect(a!.detail.note).toBe("big launch week");
  });

  it("clearing the cap goes back to the plan allowance", async () => {
    await server("select admin_set_usage($1, 500, 'limited', $2, 'one week')", [A, STAFF]);
    await server("select admin_set_usage($1, null, 'limited', $2, 'back to plan')", [A, STAFF]);
    expect((await usage(A)).allowance_source).toBe("none");
  });

  it("refuse bad input and change nothing", async () => {
    for (const [sql, params] of [
      ["select admin_set_usage($1, 0, 'limited', $2, 'zero')", [A, STAFF]],
      ["select admin_set_usage($1, 10, 'hang_up', $2, 'silence')", [A, STAFF]],
      ["select admin_set_usage($1, 10, 'limited', $2, '')", [A, STAFF]],
      ["select admin_set_usage('dddddddd-0000-0000-0000-000000000004', 10, 'limited', $1, 'nobody')", [STAFF]],
      ["select admin_set_plan_minutes('gold', 10, $1, 'no such plan')", [STAFF]],
    ] as Array<[string, unknown[]]>) {
      await expect(server(sql, params), sql).rejects.toThrow();
    }
    expect(await audits()).toEqual([]);
    expect(await rows("select * from usage_settings")).toEqual([]);
  });

  it("set a plan allowance, recorded in the audit trail", async () => {
    await server("select admin_set_plan_minutes('standard', 1000, $1, 'owner decided')", [STAFF]);
    expect((await usage(A)).allowance_minutes).toBe(1000);
    const [a] = await audits();
    expect(a).toMatchObject({ organization_id: null, action: "admin.plan_minutes_changed" });
    expect(a!.detail).toMatchObject({ plan: "standard", before: { included_minutes: null }, after: { included_minutes: 1000 } });
  });

  it("the admin list has one usage row per organization", async () => {
    await db.exec(`update usage_allowances set included_minutes = 10 where plan = 'standard'`);
    await finishedCall(A, "1 hour", 540);
    const list = await server("select * from admin_usage_rows()");
    expect(list.map((r) => r.organization_id).sort()).toEqual([A, B]);
    const a = list.find((r) => r.organization_id === A)!;
    expect(Number(a.used_seconds)).toBe(540);
    expect(a.state).toBe("warning");
  });
});
