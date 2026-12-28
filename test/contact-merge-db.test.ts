import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
const K = "c0000000-0000-0000-0000-000000000001";
const D1 = "c0000000-0000-0000-0000-000000000002";
const D2 = "c0000000-0000-0000-0000-000000000003";
const BX = "c0000000-0000-0000-0000-000000000009";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);
const merged = async (id: string) => (await q<{ merged_into: string | null }>("select merged_into from callers where id = $1", [id]))[0]!.merged_into;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_MEMBER}', 'member'), ('${ORG_B}', '${B_OWNER}', 'owner');
    insert into callers (id, organization_id, e164, name) values
      ('${K}', '${ORG_A}', '+13175550101', 'Layla'), ('${D1}', '${ORG_A}', '+13175550102', 'Layla'),
      ('${D2}', '${ORG_A}', '+13175550103', 'Layla'), ('${BX}', '${ORG_B}', '+13175550109', 'Other');
  `);
});

describe("merge contacts", () => {
  it("members and other organizations cannot merge", async () => {
    expect(await asRole(db, A_MEMBER, () => fails(() => q("select public.merge_contacts($1, $2)", [K, D1])))).toBe(true);
    expect(await asRole(db, B_OWNER, () => fails(() => q("select public.merge_contacts($1, $2)", [K, D1])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("select public.merge_contacts($1, $2)", [K, BX])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("select public.merge_contacts($1, $1)", [K])))).toBe(true);
    expect(await merged(D1)).toBeNull();
    expect(await merged(BX)).toBeNull();
  });

  it("an owner merges, chains collapse, nothing is deleted, and undo splits one back out", async () => {
    // asRole rolls back at the end, so each check runs inside the same session.
    await asRole(db, A_OWNER, async () => {
      await q("select public.merge_contacts($1, $2)", [D1, D2]);
      await q("select public.merge_contacts($1, $2)", [K, D1]);
      expect(await merged(D1)).toBe(K);
      expect(await merged(D2)).toBe(K);
      expect((await q("select count(*)::int as n from callers"))[0]).toEqual({ n: 3 });
      await q("select public.unmerge_contact($1)", [D2]);
      expect(await merged(D2)).toBeNull();
      expect(await merged(D1)).toBe(K);
    });
    // A merged contact cannot be the one kept.
    expect(
      await asRole(db, A_OWNER, async () => {
        await q("select public.merge_contacts($1, $2)", [K, D1]);
        return fails(() => q("select public.merge_contacts($1, $2)", [D1, K]));
      }),
    ).toBe(true);
  });

  it("only owners and admins of that organization can undo", async () => {
    expect(await asRole(db, A_MEMBER, () => fails(() => q("select public.unmerge_contact($1)", [D2])))).toBe(true);
    expect(await asRole(db, B_OWNER, () => fails(() => q("select public.unmerge_contact($1)", [D2])))).toBe(true);
  });

  it("browsers cannot set the pointer directly", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("update callers set merged_into = $1 where id = $2", [K, D2])))).toBe(true);
  });
});
