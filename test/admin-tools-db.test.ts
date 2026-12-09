import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000001";
const OTHER = "bbbbbbbb-0000-0000-0000-000000000002";
const MISSING = "dddddddd-0000-0000-0000-000000000004";
const OWNER = "a1111111-0000-0000-0000-000000000001";
const OUTSIDER = "b2222222-0000-0000-0000-000000000002";
const NEW_USER = "c3333333-0000-0000-0000-000000000003";
const STAFF = "f1111111-0000-0000-0000-000000000009";
const TZ = "America/Indiana/Indianapolis";

let db: PGlite;

beforeEach(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG}', 'Org', 'org'), ('${OTHER}', 'Other', 'other');
    insert into memberships values ('${ORG}', '${OWNER}', 'owner'), ('${OTHER}', '${OUTSIDER}', 'owner');
    insert into billing_accounts (organization_id, plan) values ('${ORG}', 'trial'), ('${OTHER}', 'pilot');
    insert into receptionist_configs (organization_id, display_name, timezone, webhook_url) values
      ('${ORG}', 'Org', '${TZ}', 'https://hooks.example.com/a'), ('${OTHER}', 'Other', '${TZ}', '');
  `);
});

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
const audits = () => rows<{ organization_id: string | null; actor_user_id: string; action: string; detail: Record<string, any> }>(
  "select organization_id, actor_user_id, action, detail from audit_events order by id");
const fails = async (sql: string, params: unknown[], code: string) => {
  const before = (await audits()).length;
  await expect(server(sql, params)).rejects.toMatchObject({ code });
  expect(await audits()).toHaveLength(before);
};
const as = <T>(uid: string | null, sql: string, params: unknown[] = []) => asRole(db, uid, () => rows<T>(sql, params));

describe("CRM", () => {
  const save = (org: string, stage = "onboarding", tags = ["  VIP ", "vip", "Referral", ""]) =>
    server("select admin_crm_save($1, $2, $3, $4, $5, $6, $7, $8, $9)", [org, stage, " Sam@Example.com ", "2026-12-20", tags, " Ali ", "317", "Event", STAFF]);

  it("creates and updates a card, tidying tags, with an audit event each time", async () => {
    await save(ORG);
    expect(await rows("select stage, owner_email, next_follow_up::text, tags, contact_name from crm_accounts")).toEqual([
      { stage: "onboarding", owner_email: "sam@example.com", next_follow_up: "2026-12-20", tags: ["referral", "vip"], contact_name: "Ali" },
    ]);
    await save(ORG, "active", []);
    expect(await rows("select stage, tags from crm_accounts")).toEqual([{ stage: "active", tags: [] }]);
    const a = await audits();
    expect(a.map((x) => x.action)).toEqual(["admin.crm_updated", "admin.crm_updated"]);
    expect(a[0]).toMatchObject({ organization_id: ORG, actor_user_id: STAFF, detail: { before: { stage: null }, after: { stage: "onboarding" } } });
    expect(a[1]!.detail.before).toMatchObject({ stage: "onboarding", tags: ["referral", "vip"] });
  });

  it("refuses a bad stage, owner, too many tags or a missing organization", async () => {
    await fails("select admin_crm_save($1, 'won', null, null, '{}', '', '', '', $2)", [ORG, STAFF], "22023");
    await fails("select admin_crm_save($1, 'lead', 'not-an-email', null, '{}', '', '', '', $2)", [ORG, STAFF], "22023");
    await fails("select admin_crm_save($1, 'lead', null, null, $2, '', '', '', $3)", [ORG, Array.from({ length: 11 }, (_, i) => `t${i}`), STAFF], "22023");
    await fails("select admin_crm_save($1, 'lead', null, null, '{}', '', '', '', $2)", [MISSING, STAFF], "P0002");
  });

  it("adds notes and tasks, and ticks tasks off and on again", async () => {
    const id = (await server<{ id: number }>("select admin_crm_add_note($1, 'task', ' Send pricing ', '2026-12-12', 'Sam@Example.com', $2) as id", [ORG, STAFF]))[0]!.id;
    await server("select admin_crm_add_note($1, 'call', 'Spoke to Ali', null, 'sam@example.com', $2)", [ORG, STAFF]);
    expect(await rows("select kind, body, author_email, due_on::text from crm_notes order by id")).toEqual([
      { kind: "task", body: "Send pricing", author_email: "sam@example.com", due_on: "2026-12-12" },
      { kind: "call", body: "Spoke to Ali", author_email: "sam@example.com", due_on: null },
    ]);
    await server("select admin_crm_task_done($1, true, $2)", [id, STAFF]);
    expect((await rows("select done_at from crm_notes where id = $1", [id]))[0]!.done_at).not.toBeNull();
    await fails("select admin_crm_task_done($1, true, $2)", [id, STAFF], "55000");
    await server("select admin_crm_task_done($1, false, $2)", [id, STAFF]);
    expect((await audits()).map((a) => a.action)).toEqual([
      "admin.crm_note_added", "admin.crm_note_added", "admin.crm_task_done", "admin.crm_task_reopened",
    ]);
  });

  it("refuses a due date on a note, an empty body, and ticking off a note", async () => {
    await fails("select admin_crm_add_note($1, 'note', 'x', '2026-12-12', 'sam@example.com', $2)", [ORG, STAFF], "22023");
    await fails("select admin_crm_add_note($1, 'note', '   ', null, 'sam@example.com', $2)", [ORG, STAFF], "22023");
    const id = (await server<{ id: number }>("select admin_crm_add_note($1, 'note', 'x', null, 'sam@example.com', $2) as id", [ORG, STAFF]))[0]!.id;
    await fails("select admin_crm_task_done($1, true, $2)", [id, STAFF], "22023");
    await fails("select admin_crm_task_done(999999, true, $1)", [STAFF], "P0002");
  });
});

describe("platform settings", () => {
  const save = (days: number, calls: number, open: boolean, text = "", tone = "info", note = "new pricing") =>
    server("select admin_save_settings($1, $2, $3, $4, $5, $6, $7)", [days, calls, open, text, tone, STAFF, note]);

  it("saves with a platform audit event and shows the public part to anyone", async () => {
    await save(7, 20, true, " Maintenance tonight ", "warning");
    expect(await rows("select default_trial_days, default_trial_calls, announcement from platform_settings")).toEqual([
      { default_trial_days: 7, default_trial_calls: 20, announcement: "Maintenance tonight" },
    ]);
    const [a] = await audits();
    expect(a).toMatchObject({ organization_id: null, action: "admin.settings_changed", detail: { note: "new pricing", before: { trial_days: 14 }, after: { trial_days: 7 } } });
    expect(await as(null, "select * from platform_public_settings()")).toEqual([
      { signups_open: true, announcement: "Maintenance tonight", announcement_tone: "warning" },
    ]);
  });

  it("refuses bad values and a missing reason", async () => {
    await fails("select admin_save_settings(0, 50, true, '', 'info', $1, 'reason')", [STAFF], "22023");
    await fails("select admin_save_settings(14, 0, true, '', 'info', $1, 'reason')", [STAFF], "22023");
    await fails("select admin_save_settings(14, 50, true, '', 'loud', $1, 'reason')", [STAFF], "22023");
    await fails("select admin_save_settings(14, 50, true, $1, 'info', $2, 'reason')", ["x".repeat(301), STAFF], "22023");
    await fails("select admin_save_settings(14, 50, true, '', 'info', $1, 'x')", [STAFF], "22023");
  });

  it("new signups get the trial from the settings", async () => {
    await save(5, 12, true);
    await asRole(db, NEW_USER, async () => {
      await rows(`select create_organization('New Place', 'clinic', '${TZ}')`);
      const [b] = await rows<{ plan: string; trial_call_limit: number; days: number }>(
        "select plan, trial_call_limit, round(extract(epoch from trial_ends_at - now()) / 86400)::int as days from billing_accounts");
      expect(b).toEqual({ plan: "trial", trial_call_limit: 12, days: 5 });
    });
  });

  it("closed signups stop new organizations from the website, not staff", async () => {
    await save(14, 50, false);
    await expect(asRole(db, NEW_USER, () => rows(`select create_organization('New Place', 'clinic', '${TZ}')`))).rejects.toMatchObject({ code: "55000" });
    // With no signed-in user (staff, scripts), organizations can still be created.
    await db.exec("insert into organizations (name, slug) values ('Staff made', 'staff-made')");
    expect(await rows("select name from organizations where slug = 'staff-made'")).toHaveLength(1);
  });
});

describe("feature switches", () => {
  const set = (org: string, off: string[], note = "abuse report") => server("select admin_set_features($1, $2, $3, $4)", [org, off, STAFF, note]);

  it("turns features off, clears the webhook, and records before and after", async () => {
    await set(ORG, ["webhook", "csv_export", "csv_export"]);
    expect(await rows("select disabled from organization_features")).toEqual([{ disabled: ["csv_export", "webhook"] }]);
    expect(await rows("select webhook_url from receptionist_configs where organization_id = $1", [ORG])).toEqual([{ webhook_url: "" }]);
    expect((await audits())[0]).toMatchObject({ action: "admin.features_changed", detail: { before: { turned_off: [] }, after: { turned_off: ["csv_export", "webhook"] } } });
    await fails("select admin_set_features($1, $2, $3, 'again')", [ORG, ["webhook", "csv_export"], STAFF], "55000");
    await fails("select admin_set_features($1, $2, $3, 'nope')", [ORG, ["teleport"], STAFF], "22023");
  });

  it("an owner cannot save a webhook while it is off, and can again once it is on", async () => {
    await set(ORG, ["webhook"]);
    await expect(as(OWNER, "update receptionist_configs set webhook_url = 'https://hooks.example.com/b' where organization_id = $1", [ORG]))
      .rejects.toMatchObject({ code: "42501" });
    await set(ORG, []);
    await as(OWNER, "update receptionist_configs set webhook_url = 'https://hooks.example.com/b' where organization_id = $1", [ORG]);
  });

  it("members learn only their own organization's switches", async () => {
    await set(ORG, ["website_import"]);
    expect(await as(OWNER, "select feature_enabled($1, 'website_import') as on", [ORG])).toEqual([{ on: false }]);
    expect(await as(OWNER, "select feature_enabled($1, 'csv_export') as on", [ORG])).toEqual([{ on: true }]);
    expect(await as(OUTSIDER, "select feature_enabled($1, 'website_import') as on", [ORG])).toEqual([{ on: true }]);
    expect(await as(OWNER, "select organization_id from organization_features")).toEqual([{ organization_id: ORG }]);
    expect(await as(OUTSIDER, "select organization_id from organization_features")).toEqual([]);
  });
});

describe("staff admins and the platform log", () => {
  it("adds and removes an admin, once each", async () => {
    await server("select admin_add_admin(' Pat@Example.com ', 'owner@example.com', $1, 'new hire')", [STAFF]);
    expect(await rows("select email, added_by, note from platform_admins")).toEqual([{ email: "pat@example.com", added_by: "owner@example.com", note: "new hire" }]);
    await fails("select admin_add_admin('pat@example.com', 'owner@example.com', $1, 'again')", [STAFF], "55000");
    await server("select admin_remove_admin('pat@example.com', $1, 'left')", [STAFF]);
    await fails("select admin_remove_admin('pat@example.com', $1, 'left')", [STAFF], "P0002");
    expect((await audits()).map((a) => [a.organization_id, a.action])).toEqual([[null, "admin.admin_added"], [null, "admin.admin_removed"]]);
  });

  it("logs only the fixed staff actions", async () => {
    await server("select admin_log(null, 'admin.user_disabled', $1, $2, 'spam account')", [{ user_id: NEW_USER }, STAFF]);
    expect((await audits())[0]).toMatchObject({ action: "admin.user_disabled", detail: { user_id: NEW_USER, note: "spam account", by: "platform_admin" } });
    await fails("select admin_log(null, 'billing.subscription_synced', '{}', $1, 'fake')", [STAFF], "22023");
  });
});

describe("what browsers can reach", () => {
  it("every table still has row level security on", async () => {
    expect(await rows(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`)).toEqual([]);
  });

  it("browser roles cannot read the CRM, settings table or admin list", async () => {
    for (const t of ["crm_accounts", "crm_notes", "platform_settings", "platform_admins"]) {
      await expect(as(OWNER, `select * from ${t}`)).rejects.toThrow(/permission denied/);
      await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/);
    }
  });

  it("browser roles cannot call any staff function", async () => {
    const calls = [
      `select admin_crm_save('${ORG}', 'lead', null, null, '{}', '', '', '', '${OWNER}')`,
      `select admin_crm_add_note('${ORG}', 'note', 'x', null, 'a@b.co', '${OWNER}')`,
      `select admin_crm_task_done(1, true, '${OWNER}')`,
      `select admin_save_settings(14, 50, true, '', 'info', '${OWNER}', 'reason')`,
      `select admin_set_features('${ORG}', '{}', '${OWNER}', 'reason')`,
      `select admin_add_admin('me@example.com', 'me@example.com', '${OWNER}', 'reason')`,
      `select admin_remove_admin('me@example.com', '${OWNER}', 'reason')`,
      `select admin_log(null, 'admin.user_enabled', '{}', '${OWNER}', 'reason')`,
    ];
    for (const sql of calls) {
      await expect(as(OWNER, sql)).rejects.toThrow(/permission denied/);
      await expect(as(null, sql)).rejects.toThrow(/permission denied/);
    }
    expect(await audits()).toEqual([]);
  });

  it("nobody holds truncate, references or trigger on the new tables", async () => {
    expect(await rows(`select table_name, grantee, privilege_type from information_schema.role_table_grants
      where table_schema = 'public'
        and table_name in ('crm_accounts', 'crm_notes', 'platform_settings', 'organization_features', 'platform_admins')
        and grantee in ('anon', 'authenticated', 'service_role')
        and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'INSERT', 'UPDATE', 'DELETE')`)).toEqual([]);
  });
});
