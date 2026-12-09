import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-0000000000a1";
const ORG_B = "bbbbbbbb-0000-0000-0000-0000000000b1";
const A_MEMBER = "a1111111-0000-0000-0000-0000000000a2";
const CALL_A = "cccccccc-0000-0000-0000-0000000000a1";
const CALL_B = "cccccccc-0000-0000-0000-0000000000b1";

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'ra'), ('${ORG_B}', 'B', 'rb');
    insert into memberships values ('${ORG_A}', '${A_MEMBER}', 'member');
    insert into calls (id, organization_id, review_reason) values ('${CALL_A}', '${ORG_A}', 'Upset caller'), ('${CALL_B}', '${ORG_B}', 'Upset caller');
  `);
});

describe("check this call", () => {
  it("refuses a reason over 300 characters", async () => {
    await expect(q("update calls set review_reason = $1 where id = $2", ["x".repeat(301), CALL_A])).rejects.toThrow();
  });

  it("a member marks their own call checked, never another organization's", async () => {
    const rows = await asRole(db, A_MEMBER, async () => {
      await q("select mark_call_checked($1)", [CALL_A]);
      await q("select mark_call_checked($1)", [CALL_B]);
      await q("reset role");
      return q<{ id: string; reviewed_at: string | null }>("select id, reviewed_at from calls");
    });
    expect(rows.find((r) => r.id === CALL_A)?.reviewed_at).not.toBeNull();
    expect(rows.find((r) => r.id === CALL_B)?.reviewed_at).toBeNull();
  });
});
