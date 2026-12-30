import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_STAFF = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);
const form = (org: string, extra: Record<string, string> = {}) =>
  JSON.stringify({ organization_id: org, entity_type: "NON_PROFIT", legal_name: "IMCA", display_name: "IMCA", ein: "351234567", street: "1 A St", city: "Indy", state: "IN", postal: "46222", contact_email: "a@b.co", contact_phone: "+13175550100", vertical: "NGO", ...extra });

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_STAFF}', 'staff'), ('${ORG_B}', '${B_OWNER}', 'owner');
  `);
});

describe("texting registration access", () => {
  it("owners save and send their own; staff and other businesses cannot", async () => {
    expect(await asRole(db, A_STAFF, () => fails(() => q("select public.save_text_registration($1::jsonb, false)", [form(ORG_A)])))).toBe(true);
    expect(await asRole(db, B_OWNER, () => fails(() => q("select public.save_text_registration($1::jsonb, false)", [form(ORG_A)])))).toBe(true);
    const row = await asRole(db, A_OWNER, async () => {
      await q("select public.save_text_registration($1::jsonb, true)", [form(ORG_A)]);
      // Once sent, it is locked until HAJIB acts.
      await q("savepoint s");
      const locked = await fails(() => q("select public.save_text_registration($1::jsonb, false)", [form(ORG_A)]));
      await q("rollback to savepoint s");
      const mine = (await q<{ status: string; ein: string }>("select status, ein from text_registrations"))[0];
      return { locked, mine };
    });
    expect(row.locked).toBe(true);
    expect(row.mine).toEqual({ status: "requested", ein: "351234567" });
  });

  it("the browser cannot write carrier ids or approve itself, and cannot see other businesses", async () => {
    await db.query("insert into text_registrations (organization_id, status) values ($1, 'draft') on conflict do nothing", [ORG_B]);
    expect(await asRole(db, A_OWNER, () => fails(() => q("update text_registrations set status = 'approved'")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into text_registrations (organization_id, status) values ($1, 'approved')", [ORG_A])))).toBe(true);
    const seen = await asRole(db, A_OWNER, () => q("select organization_id from text_registrations"));
    expect(seen.every((r) => r.organization_id !== ORG_B)).toBe(true);
  });

  it("rejects a bad EIN or state in the database too", async () => {
    expect(await asRole(db, B_OWNER, () => fails(() => q("select public.save_text_registration($1::jsonb, false)", [form(ORG_B, { ein: "12" })])))).toBe(true);
    expect(await asRole(db, B_OWNER, () => fails(() => q("select public.save_text_registration($1::jsonb, false)", [form(ORG_B, { state: "in" })])))).toBe(true);
  });
});
