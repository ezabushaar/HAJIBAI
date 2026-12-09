import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

// Live transfer settings (migration 0019): which staff may receive a transferred call, and when.
const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
const DESK = "a0000000-0000-0000-0000-0000000000d1";
const IMAM = "a0000000-0000-0000-0000-0000000000d2";
const NO_PHONE = "a0000000-0000-0000-0000-0000000000d3";

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const fails = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
  } catch {
    return true;
  }
  return false;
};
const setTransfer = (contact: string, allowed: boolean, label: string | null) =>
  q("select public.set_contact_transfer($1, $2, $3)", [contact, allowed, label]);

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_MEMBER}', 'member'), ('${ORG_B}', '${B_OWNER}', 'owner');
    insert into contacts (id, organization_id, display_name, phone_e164) values
      ('${DESK}', '${ORG_A}', 'Front desk', '+13175550101'),
      ('${IMAM}', '${ORG_A}', 'Imam', '+13175550102'),
      ('${NO_PHONE}', '${ORG_A}', 'No phone', null);
  `);
});

const rulesFor = (org: string) =>
  q<{ contact_ids: string[]; hours_label: string | null; priority: number }>(
    "select contact_ids, hours_label, priority from routing_rules where organization_id = $1 and intent = 'general' order by priority",
    [org],
  );

describe("live transfer settings", () => {
  it("an owner allows a contact during a schedule; the voice agent gets one general rule for it", async () => {
    await asRole(db, A_OWNER, async () => {
      await setTransfer(DESK, true, "Office");
      expect(await q("select approved from contacts where id = $1", [DESK])).toEqual([{ approved: true }]);
      expect(await rulesFor(ORG_A)).toEqual([{ contact_ids: [DESK], hours_label: "Office", priority: 1 }]);

      // Saving again replaces the rule instead of adding a second one.
      await setTransfer(DESK, true, "  ");
      expect(await rulesFor(ORG_A)).toEqual([{ contact_ids: [DESK], hours_label: null, priority: 1 }]);

      // A second person goes after the first.
      await setTransfer(IMAM, true, "Office");
      expect((await rulesFor(ORG_A)).map((r) => [r.contact_ids[0], r.priority])).toEqual([[DESK, 1], [IMAM, 2]]);

      // Turning transfer off removes the rule and the approval.
      await setTransfer(DESK, false, null);
      expect(await q("select approved from contacts where id = $1", [DESK])).toEqual([{ approved: false }]);
      expect((await rulesFor(ORG_A)).map((r) => r.contact_ids[0])).toEqual([IMAM]);
    });
  });

  it("a contact with no phone number cannot be allowed to receive transfers", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => setTransfer(NO_PHONE, true, null)))).toBe(true);
    expect(await fails(() => q("update contacts set approved = true where id = $1", [NO_PHONE]))).toBe(true);
  });

  it("members, other organizations and signed-out visitors cannot change who receives transfers", async () => {
    expect(await asRole(db, A_MEMBER, () => fails(() => setTransfer(DESK, true, null)))).toBe(true);
    expect(await asRole(db, B_OWNER, () => fails(() => setTransfer(DESK, true, null)))).toBe(true);
    expect(await asRole(db, null, () => fails(() => setTransfer(DESK, true, null)))).toBe(true);
    expect(await asRole(db, B_OWNER, () => q("select id from contacts"))).toEqual([]);
  });

  it("a schedule name is kept short", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => setTransfer(DESK, true, "x".repeat(41))))).toBe(true);
  });

  it("deleting a contact removes it from every routing rule", async () => {
    await asRole(db, A_OWNER, async () => {
      await setTransfer(IMAM, true, "Office");
      await q("delete from contacts where id = $1", [IMAM]);
      expect(await q("select id from routing_rules where $1 = any(contact_ids)", [IMAM])).toEqual([]);
    });
  });

  it("the voice agent records the outcome with a short detail; members read their own only", async () => {
    await asServer(db, async () => {
      await q("insert into transfer_attempts (organization_id, contact_id, status, detail) values ($1, $2, 'busy', '486 Busy Here')", [ORG_A, DESK]);
      expect(await fails(() => q("insert into transfer_attempts (organization_id, status, detail) values ($1, 'failed', $2)", [ORG_A, "x".repeat(81)]))).toBe(true);
    });
    await q("insert into transfer_attempts (organization_id, contact_id, status, detail) values ($1, $2, 'no_answer', 'timed out')", [ORG_A, DESK]);
    expect(await asRole(db, A_MEMBER, () => q("select status, detail from transfer_attempts"))).toEqual([{ status: "no_answer", detail: "timed out" }]);
    expect(await asRole(db, B_OWNER, () => q("select id from transfer_attempts"))).toEqual([]);
  });
});
