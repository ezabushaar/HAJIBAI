import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { makeDb } from "./pg.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000001";
const OTHER = "bbbbbbbb-0000-0000-0000-000000000002";
const OWNER = "a1111111-0000-0000-0000-000000000001";
const ADMIN = "a2222222-0000-0000-0000-000000000002";
const MEMBER = "a3333333-0000-0000-0000-000000000003";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
const STAFF = "f1111111-0000-0000-0000-000000000009";

let db: PGlite;
const rows = async <T = Record<string, any>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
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
// As a signed-in user, committed, so triggers' audit rows stay for the next check.
const as = async <T = Record<string, any>>(uid: string, sql: string, params: unknown[] = []): Promise<T[]> => {
  await db.exec("begin");
  try {
    await db.query("select set_config('test.uid', $1, true)", [uid]);
    await db.exec("set local role authenticated");
    const out = await rows<T>(sql, params);
    await db.exec("commit");
    return out;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
};

beforeEach(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG}', 'Org', 'org'), ('${OTHER}', 'Other', 'other');
    insert into memberships values ('${ORG}', '${OWNER}', 'owner'), ('${ORG}', '${ADMIN}', 'admin'), ('${ORG}', '${MEMBER}', 'member'), ('${OTHER}', '${B_OWNER}', 'owner');
    insert into billing_accounts (organization_id, plan) values ('${ORG}', 'trial'), ('${OTHER}', 'trial');
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG}', 'Org', 'UTC'), ('${OTHER}', 'Other', 'UTC');
  `);
});

describe("activity for customers", () => {
  it("records what owners change, and shows it to owners and admins of that organization only", async () => {
    await as(OWNER, "update receptionist_configs set greeting = 'Hello there, thanks for calling'");
    const seen = await as<{ action: string; who: string; detail: any }>(ADMIN, "select action, who, detail from org_activity($1, null, 50)", [ORG]);
    expect(seen).toEqual([{ action: "settings.changed", who: "member", detail: { fields: ["greeting"] } }]);
    await expect(as(MEMBER, "select * from org_activity($1, null, 50)", [ORG])).rejects.toMatchObject({ code: "42501" });
    await expect(as(B_OWNER, "select * from org_activity($1, null, 50)", [ORG])).rejects.toMatchObject({ code: "42501" });
  });

  it("no longer lets customers read the raw audit table", async () => {
    await expect(as(OWNER, "select * from audit_events")).rejects.toBeTruthy();
  });

  it("shows staff account changes without their internal reason, and hides CRM and notes", async () => {
    await server("select admin_extend_trial($1, 7, 0, $2, 'asked on the phone')", [ORG, STAFF]);
    await server("select admin_crm_save($1, 'at_risk', null, null, array['churn'], '', '', '', $2)", [ORG, STAFF]);
    const seen = await as<{ action: string; who: string; detail: any }>(OWNER, "select action, who, detail from org_activity($1, null, 50)", [ORG]);
    expect(seen.map((r) => [r.action, r.who])).toEqual([["admin.trial_extended", "staff"]]);
    expect(JSON.stringify(seen)).not.toContain("asked on the phone");
  });

  it("does not record changes the server makes", async () => {
    await rows("update receptionist_configs set greeting = 'Server set' where organization_id = $1", [ORG]);
    expect(await rows("select count(*)::int as n from audit_events where action = 'settings.changed'")).toEqual([{ n: 0 }]);
  });
});

describe("retention", () => {
  it("owners and admins set it between 30 and 3650 days, or off", async () => {
    await as(ADMIN, "select set_retention($1, 90)", [ORG]);
    expect(await rows("select retention_days from org_data_settings")).toEqual([{ retention_days: 90 }]);
    await as(OWNER, "select set_retention($1, null)", [ORG]);
    expect(await rows("select retention_days from org_data_settings")).toEqual([{ retention_days: null }]);
    await expect(as(OWNER, "select set_retention($1, 7)", [ORG])).rejects.toMatchObject({ code: "22023" });
    await expect(as(MEMBER, "select set_retention($1, 90)", [ORG])).rejects.toMatchObject({ code: "42501" });
    await expect(as(B_OWNER, "select set_retention($1, 90)", [ORG])).rejects.toMatchObject({ code: "42501" });
  });

  it("the daily job deletes calls and messages older than the setting, in that organization only", async () => {
    await db.exec(`
      insert into calls (organization_id, started_at) values ('${ORG}', now() - interval '100 days'), ('${ORG}', now() - interval '10 days'), ('${OTHER}', now() - interval '100 days');
      insert into messages (organization_id, body, created_at) values ('${ORG}', 'old', now() - interval '100 days'), ('${ORG}', 'new', now());
    `);
    await as(OWNER, "select set_retention($1, 90)", [ORG]);
    const out = await server<{ purge_old_data: any }>("select purge_old_data()");
    expect(out[0]?.purge_old_data).toMatchObject({ calls: 1, messages: 1, organizations: 0 });
    expect(await rows("select organization_id from calls order by organization_id")).toEqual([{ organization_id: ORG }, { organization_id: OTHER }]);
    expect(await rows("select body from messages")).toEqual([{ body: "new" }]);
  });

  it("customers cannot run the job", async () => {
    await expect(as(OWNER, "select purge_old_data()")).rejects.toBeTruthy();
  });
});

describe("deleting an organization", () => {
  it("only the owner asks, can undo within 7 days, and the job deletes it after", async () => {
    await expect(as(ADMIN, "select request_org_deletion($1)", [ORG])).rejects.toMatchObject({ code: "42501" });
    await as(OWNER, "select request_org_deletion($1)", [ORG]);
    expect((await rows<{ at: boolean }>("select deletion_requested_at is not null as at from org_data_settings"))[0]?.at).toBe(true);
    await as(OWNER, "select cancel_org_deletion($1)", [ORG]);
    expect((await rows<{ at: boolean }>("select deletion_requested_at is not null as at from org_data_settings"))[0]?.at).toBe(false);
    await as(OWNER, "select request_org_deletion($1)", [ORG]);
    await server("select purge_old_data()");
    expect(await rows("select count(*)::int as n from organizations where id = $1", [ORG])).toEqual([{ n: 1 }]);
    await db.exec("update org_data_settings set deletion_requested_at = now() - interval '8 days'");
    const out = await server<{ purge_old_data: any }>("select purge_old_data()");
    expect(out[0]?.purge_old_data).toMatchObject({ organizations: 1 });
    expect(await rows("select count(*)::int as n from organizations where id = $1", [ORG])).toEqual([{ n: 0 }]);
    expect(await rows("select action from audit_events where action = 'organization.deleted'")).toEqual([{ action: "organization.deleted" }]);
  });

  it("is refused while a plan is paid or a phone number is attached", async () => {
    await db.exec(`update billing_accounts set status = 'active' where organization_id = '${ORG}'`);
    await expect(as(OWNER, "select request_org_deletion($1)", [ORG])).rejects.toMatchObject({ code: "55000" });
    await db.exec(`update billing_accounts set status = 'canceled' where organization_id = '${ORG}'`);
    await db.exec(`insert into phone_numbers (organization_id, e164) values ('${ORG}', '+13175550100')`);
    await expect(as(OWNER, "select request_org_deletion($1)", [ORG])).rejects.toMatchObject({ code: "55000" });
  });
});
