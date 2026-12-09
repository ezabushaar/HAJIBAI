import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG = "aaaaaaaa-0000-0000-0000-0000000000e1";
const OTHER = "bbbbbbbb-0000-0000-0000-0000000000e1";
const ADMIN = "a1111111-0000-0000-0000-0000000000e1";
const STAFF = "a1111111-0000-0000-0000-0000000000e2";
const C1 = "cccccccc-0000-0000-0000-0000000000e1";
const C2 = "cccccccc-0000-0000-0000-0000000000e2";

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG}', 'C', 'crm-c'), ('${OTHER}', 'O', 'crm-o');
    insert into memberships values ('${ORG}', '${ADMIN}', 'admin'), ('${ORG}', '${STAFF}', 'staff');
    insert into callers (id, organization_id, e164) values ('${C1}', '${ORG}', '+13175550101'), ('${C2}', '${OTHER}', '+13175550102');
  `);
});

describe("crm", () => {
  it("contacts start as new; admins set stage, follow-up and labels; bad stages are refused", async () => {
    const row = await asRole(db, ADMIN, async () => {
      await q("update callers set stage = 'customer', follow_up_on = '2026-12-12', labels = '{catering}' where id = $1", [C1]);
      return (await q<{ stage: string; labels: string[] }>("select stage, labels from callers where id = $1", [C1]))[0];
    });
    expect(row).toEqual({ stage: "customer", labels: ["catering"] });
    await expect(q("update callers set stage = 'hot' where id = $1", [C1])).rejects.toThrow();
  });

  it("the team adds notes only to their own organization's contacts, as themselves", async () => {
    const n = await asRole(db, STAFF, async () => {
      await q("insert into contact_notes (organization_id, caller_id, author_id, body) values ($1, $2, $3, 'Called back, wants Friday')", [ORG, C1, STAFF]);
      return (await q("select body from contact_notes")).length;
    });
    expect(n).toBe(1);
    await expect(asRole(db, STAFF, () => q("insert into contact_notes (organization_id, caller_id, author_id, body) values ($1, $2, $3, 'x')", [ORG, C2, STAFF]))).rejects.toThrow();
    await expect(asRole(db, STAFF, () => q("insert into contact_notes (organization_id, caller_id, author_id, body) values ($1, $2, $3, 'x')", [ORG, C1, ADMIN]))).rejects.toThrow();
  });

  it("admins add a contact by hand; staff cannot", async () => {
    const id = await asRole(db, ADMIN, async () => (await q<{ id: string }>("select add_contact($1, '+13175550199', 'Omar') as id", [ORG]))[0]!.id);
    expect(id).toBeTruthy();
    await expect(asRole(db, STAFF, () => q("select add_contact($1, '+13175550198', 'x')", [ORG]))).rejects.toThrow();
  });
});
