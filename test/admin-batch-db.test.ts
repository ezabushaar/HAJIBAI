import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000001";
const OTHER = "bbbbbbbb-0000-0000-0000-000000000002";
const MISSING = "dddddddd-0000-0000-0000-000000000004";
const OWNER = "a1111111-0000-0000-0000-000000000001";
const STAFF = "f1111111-0000-0000-0000-000000000009";

let db: PGlite;

beforeEach(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG}', 'Org', 'org'), ('${OTHER}', 'Other', 'other');
    insert into memberships values ('${ORG}', '${OWNER}', 'owner');
  `);
});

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
const actions = async () => (await rows<{ action: string }>("select action from audit_events order by id")).map((r) => r.action);

describe("staff roles", () => {
  it("an owner changes a staff member's role, with a reason, and it is logged", async () => {
    await server("select admin_add_admin('sam@example.com', 'boss@example.com', $1, 'helps with support')", [STAFF]);
    expect(await rows("select role from platform_admins")).toEqual([{ role: "staff" }]);
    await server("select admin_set_admin_role(' Sam@Example.com ', 'readonly', $1, 'temporary helper')", [STAFF]);
    expect(await rows("select role from platform_admins")).toEqual([{ role: "readonly" }]);
    expect(await actions()).toEqual(["admin.admin_added", "admin.admin_role_changed"]);
  });

  it("refuses an unknown role, a missing admin and a missing reason", async () => {
    await server("select admin_add_admin('sam@example.com', 'boss@example.com', $1, 'helps with support')", [STAFF]);
    await expect(server("select admin_set_admin_role('sam@example.com', 'owner', $1, 'promote')", [STAFF])).rejects.toMatchObject({ code: "22023" });
    await expect(server("select admin_set_admin_role('nobody@example.com', 'support', $1, 'promote')", [STAFF])).rejects.toMatchObject({ code: "P0002" });
    await expect(server("select admin_set_admin_role('sam@example.com', 'support', $1, '')", [STAFF])).rejects.toMatchObject({ code: "22023" });
  });
});

describe("bulk CRM", () => {
  it("changes only the stage or owner and keeps the rest of each card", async () => {
    await server("select admin_crm_save($1, 'onboarding', 'amy@example.com', '2026-12-20', array['vip'], 'Ali', '317', 'Event', $2)", [ORG, STAFF]);
    const out = await server<{ n: number }>("select admin_crm_bulk(array[$1, $2, $3]::uuid[], 'active', null, false, $4) as n", [ORG, OTHER, MISSING, STAFF]);
    expect(out[0]?.n).toBe(2);
    expect(await rows("select organization_id, stage, owner_email, tags, contact_name from crm_accounts order by organization_id")).toEqual([
      { organization_id: ORG, stage: "active", owner_email: "amy@example.com", tags: ["vip"], contact_name: "Ali" },
      { organization_id: OTHER, stage: "active", owner_email: null, tags: [], contact_name: "" },
    ]);
    await server("select admin_crm_bulk(array[$1]::uuid[], null, 'Bo@Example.com', false, $2)", [OTHER, STAFF]);
    expect(await rows("select stage, owner_email from crm_accounts where organization_id = $1", [OTHER])).toEqual([{ stage: "active", owner_email: "bo@example.com" }]);
    await server("select admin_crm_bulk(array[$1]::uuid[], null, null, true, $2)", [OTHER, STAFF]);
    expect(await rows("select owner_email from crm_accounts where organization_id = $1", [OTHER])).toEqual([{ owner_email: null }]);
    expect((await actions()).filter((a) => a === "admin.crm_bulk_updated")).toHaveLength(4);
  });

  it("refuses an empty change, a bad stage and too many organizations", async () => {
    await expect(server("select admin_crm_bulk(array[$1]::uuid[], null, null, false, $2)", [ORG, STAFF])).rejects.toMatchObject({ code: "22023" });
    await expect(server("select admin_crm_bulk(array[$1]::uuid[], 'won', null, false, $2)", [ORG, STAFF])).rejects.toMatchObject({ code: "22023" });
    await expect(server("select admin_crm_bulk(array_fill($1::uuid, array[201]), 'lead', null, false, $2)", [ORG, STAFF])).rejects.toMatchObject({ code: "22023" });
  });

  it("customers cannot call it", async () => {
    await expect(asRole(db, OWNER, () => rows("select admin_crm_bulk(array[$1]::uuid[], 'lost', null, false, $2)", [ORG, OWNER]))).rejects.toBeTruthy();
  });
});

describe("notes on users", () => {
  it("staff add notes; customers can neither read nor add them", async () => {
    await server("select admin_user_note_add($1, ' Called about billing ', 'Sam@Example.com', $2)", [OWNER, STAFF]);
    expect(await server("select author_email, body from admin_user_notes")).toEqual([{ author_email: "sam@example.com", body: "Called about billing" }]);
    expect(await actions()).toEqual(["admin.user_note_added"]);
    await expect(server("select admin_user_note_add($1, '  ', 'sam@example.com', $2)", [OWNER, STAFF])).rejects.toMatchObject({ code: "22023" });
    await expect(asRole(db, OWNER, () => rows("select * from admin_user_notes"))).rejects.toBeTruthy();
    await expect(asRole(db, OWNER, () => rows("select admin_user_note_add($1, 'x', 'a@b.co', $1)", [OWNER]))).rejects.toBeTruthy();
  });
});

describe("export log", () => {
  it("records a CSV download", async () => {
    await server("select admin_log(null, 'admin.orgs_exported', '{\"rows\": 3}', $1, 'CSV download')", [STAFF]);
    expect(await actions()).toEqual(["admin.orgs_exported"]);
  });
});
