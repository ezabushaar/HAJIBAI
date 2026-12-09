import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const B_CONTACT = "bbbbbbbb-cccc-0000-0000-000000000001";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_MEMBER}', 'member');
    insert into contacts (id, organization_id, display_name, phone_e164) values ('${B_CONTACT}', '${ORG_B}', 'B staff', '+13175550111');
  `);
});

describe("staff and transfer rules", () => {
  it("owners add people and rules for their own organization", async () => {
    await asRole(db, A_OWNER, async () => {
      const [c] = await q<{ id: string }>(
        "insert into contacts (organization_id, display_name, phone_e164, approved) values ($1, 'Sara', '+13175550123', true) returning id",
        [ORG_A],
      );
      await q("insert into routing_rules (organization_id, intent, contact_ids, hours_label, fallback) values ($1, 'sales', array[$2::uuid], 'office', 'voicemail')", [ORG_A, c!.id]);
      expect(await q("select intent, fallback from routing_rules")).toEqual([{ intent: "sales", fallback: "voicemail" }]);
    });
  });

  it("a rule cannot name another organization's staff", async () => {
    expect(
      await asRole(db, A_OWNER, () =>
        fails(() => q("insert into routing_rules (organization_id, intent, contact_ids) values ($1, 'x', array[$2::uuid])", [ORG_A, B_CONTACT])),
      ),
    ).toBe(true);
  });

  it("members cannot add people or rules, and bad numbers and fallbacks are refused", async () => {
    expect(await asRole(db, A_MEMBER, () => fails(() => q("insert into contacts (organization_id, display_name) values ($1, 'x')", [ORG_A])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into contacts (organization_id, display_name, phone_e164) values ($1, 'x', '555')", [ORG_A])))).toBe(true);
    expect(
      await asRole(db, A_OWNER, () => fails(() => q("insert into routing_rules (organization_id, intent, fallback) values ($1, 'x', 'page_me')", [ORG_A]))),
    ).toBe(true);
  });
});
