import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { makeDb } from "./pg.js";

// Like asRole in pg.ts, but keeps what succeeded, so one step can build on the last.
async function asRole<T>(db: PGlite, userId: string, fn: () => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    await db.exec(`select set_config('test.uid', '${userId}', true)`);
    await db.exec("set local role authenticated");
    const out = await fn();
    await db.exec("commit");
    return out;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
}

const ORG = "aaaaaaaa-0000-0000-0000-0000000000f1";
const OTHER = "bbbbbbbb-0000-0000-0000-0000000000f1";
const ADMIN = "a1111111-0000-0000-0000-0000000000f1";
const STAFF = "a1111111-0000-0000-0000-0000000000f2";
const STAFF2 = "a1111111-0000-0000-0000-0000000000f3";
const OUTSIDER = "a1111111-0000-0000-0000-0000000000f4";

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0]!;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG}', 'P', 'ph-p'), ('${OTHER}', 'O', 'ph-o');
    insert into memberships values ('${ORG}', '${ADMIN}', 'admin'), ('${ORG}', '${STAFF}', 'staff'),
      ('${ORG}', '${STAFF2}', 'staff'), ('${OTHER}', '${OUTSIDER}', 'owner');
    insert into phone_numbers (organization_id, e164) values ('${ORG}', '+13175550100'), ('${ORG}', '+13175550101'),
      ('${OTHER}', '+13175550199');
  `);
});

describe("team lines", () => {
  it("admins give a team member a line with an extension and one of the business's numbers", async () => {
    const id = await asRole(db, ADMIN, async () =>
      (await one<{ id: string }>("select admin_save_line($1, $2, '101', 'Omar', '+13175550101', true, true) as id", [ORG, STAFF])).id);
    expect(id).toBeTruthy();
    const row = await one("select extension, direct_e164, caller_id from team_lines where id = $1", [id]);
    expect(row).toEqual({ extension: "101", direct_e164: "+13175550101", caller_id: "company" });
  });

  it("refuses extensions that could collide with 911 or other service codes", async () => {
    for (const ext of ["911", "9111", "411", "011", "12", "123456"]) {
      await expect(asRole(db, ADMIN, () => q("select admin_save_line($1, $2, $3, 'X', null, true, true)", [ORG, STAFF2, ext]))).rejects.toThrow();
    }
  });

  it("refuses another business's number, a duplicate extension, and non-admins", async () => {
    await expect(asRole(db, ADMIN, () => q("select admin_save_line($1, $2, '102', 'S', '+13175550199', true, true)", [ORG, STAFF2]))).rejects.toThrow();
    await expect(asRole(db, ADMIN, () => q("select admin_save_line($1, $2, '101', 'S', null, true, true)", [ORG, STAFF2]))).rejects.toThrow();
    await expect(asRole(db, STAFF, () => q("select admin_save_line($1, $2, '102', 'S', null, true, true)", [ORG, STAFF2]))).rejects.toThrow();
    await expect(asRole(db, OUTSIDER, () => q("select admin_save_line($1, $2, '102', 'S', null, true, true)", [ORG, STAFF2]))).rejects.toThrow();
  });

  it("a team member sets their own cell and caller ID; direct caller ID needs a direct number", async () => {
    await asRole(db, STAFF, () => q("select save_my_line($1, '+13175550177', true, true, 'direct')", [ORG]));
    expect(await one("select cell_e164, ring_cell, caller_id from team_lines where user_id = $1", [STAFF])).toEqual({
      cell_e164: "+13175550177", ring_cell: true, caller_id: "direct",
    });
    await asRole(db, ADMIN, () => q("select admin_save_line($1, $2, '102', 'Sara', null, true, true)", [ORG, STAFF2]));
    await asRole(db, STAFF2, () => q("select save_my_line($1, null, true, true, 'direct')", [ORG]));
    expect(await one("select ring_cell, caller_id from team_lines where user_id = $1", [STAFF2])).toEqual({ ring_cell: false, caller_id: "company" });
  });
});

describe("911", () => {
  it("business locations need an admin; anyone may add a personal one, seen only by them and admins", async () => {
    const biz = await asRole(db, ADMIN, async () =>
      (await one<{ id: string }>("select add_emergency_location($1, 'Shop', '42 Oak St', 'Suite 2', 'Indianapolis', 'in', '46204', false) as id", [ORG])).id);
    await expect(asRole(db, STAFF, () => q("select add_emergency_location($1, 'Shop 2', '1 Main St', '', 'Indianapolis', 'IN', '46204', false)", [ORG]))).rejects.toThrow();
    const home = await asRole(db, STAFF, async () =>
      (await one<{ id: string }>("select add_emergency_location($1, 'Home', '9 Elm St', 'Apt 4', 'Carmel', 'IN', '46032', true) as id", [ORG])).id);
    const seenByStaff2 = await asRole(db, STAFF2, async () => (await q("select id from emergency_locations")).map((r) => r.id));
    expect(seenByStaff2).toEqual([biz]);
    const seenByAdmin = await asRole(db, ADMIN, async () => (await q("select id from emergency_locations")).length);
    expect(seenByAdmin).toBe(2);
    expect((await one<{ state: string }>("select state from emergency_locations where id = $1", [biz])).state).toBe("IN");

    // A line can use a business location or its owner's own personal one, never someone else's.
    await asRole(db, STAFF, () => q("select confirm_my_location($1, $2, $3)", [ORG, home, "a".repeat(64)]));
    await expect(asRole(db, STAFF2, () => q("select confirm_my_location($1, $2, $3)", [ORG, home, "b".repeat(64)]))).rejects.toThrow();
    await asRole(db, STAFF2, () => q("select confirm_my_location($1, $2, $3)", [ORG, biz, "b".repeat(64)]));
  });

  it("keeps a record of who accepted the 911 notice", async () => {
    await asRole(db, STAFF, () => q("select accept_e911_notice($1, '2026-12-09')", [ORG]));
    await asRole(db, STAFF, () => q("select accept_e911_notice($1, '2026-12-09')", [ORG]));
    expect((await q("select * from e911_notices where user_id = $1", [STAFF])).length).toBe(1);
    await expect(asRole(db, OUTSIDER, () => q("select accept_e911_notice($1, '2026-12-09')", [ORG]))).rejects.toThrow();
  });

  it("every member sees a 911 alert from their business and can mark it seen; others cannot", async () => {
    const { id } = await one<{ id: string }>(
      "insert into emergency_calls (organization_id, dialed, caller_name, location_text) values ($1, '911', 'Omar', '42 Oak St') returning id", [ORG]);
    expect(await asRole(db, STAFF2, async () => (await q("select id from emergency_calls")).length)).toBe(1);
    expect(await asRole(db, OUTSIDER, async () => (await q("select id from emergency_calls")).length)).toBe(0);
    await asRole(db, STAFF2, () => q("select mark_emergency_seen($1, $2)", [ORG, id]));
    expect((await one<{ seen_by: string[] }>("select seen_by from emergency_calls where id = $1", [id])).seen_by).toEqual([STAFF2]);
  });

  it("only owners and admins choose who else is told; bad emails are dropped", async () => {
    await asRole(db, ADMIN, () => q("select save_phone_settings($1, array['Desk@Shop.com', 'nope', 'desk@shop.com'], 20)", [ORG]));
    expect(await one("select e911_notify_emails, ring_seconds from phone_settings where organization_id = $1", [ORG])).toEqual({
      e911_notify_emails: ["desk@shop.com"], ring_seconds: 20,
    });
    await expect(asRole(db, STAFF, () => q("select save_phone_settings($1, '{}', 20)", [ORG]))).rejects.toThrow();
  });
});

describe("rings", () => {
  it("a ring is visible only to the person whose line it rings", async () => {
    const line = (await one<{ id: string }>("select id from team_lines where user_id = $1", [STAFF])).id;
    await q("insert into rings (organization_id, line_id, room, from_label) values ($1, $2, 'call-1', 'Caller')", [ORG, line]);
    expect(await asRole(db, STAFF, async () => (await q("select id from rings")).length)).toBe(1);
    expect(await asRole(db, STAFF2, async () => (await q("select id from rings")).length)).toBe(0);
    expect(await asRole(db, ADMIN, async () => (await q("select id from rings")).length)).toBe(0);
  });
});

describe("911 state on numbers", () => {
  it("the server may update only the 911 columns of a number", async () => {
    await db.exec("begin; set local role service_role");
    try {
      await db.query("update phone_numbers set e911_status = 'pending', e911_checked_at = now() where e164 = '+13175550100'");
      await expect(db.query("update phone_numbers set organization_id = $1 where e164 = '+13175550100'", [OTHER])).rejects.toThrow();
    } finally {
      await db.exec("rollback");
    }
  });
});
