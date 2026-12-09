import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG = "aaaaaaaa-0000-0000-0000-0000000000d1";
const OTHER = "bbbbbbbb-0000-0000-0000-0000000000d1";
const ADMIN = "a1111111-0000-0000-0000-0000000000d1";
const STAFF = "a1111111-0000-0000-0000-0000000000d2";
const H = (c: string) => c.repeat(64);

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG}', 'K', 'keys-k'), ('${OTHER}', 'O', 'keys-o');
    insert into memberships values ('${ORG}', '${ADMIN}', 'admin'), ('${ORG}', '${STAFF}', 'staff');
  `);
});

describe("api keys", () => {
  it("an admin creates a key and sees it without its hash; staff cannot create keys", async () => {
    const rows = await asRole(db, ADMIN, async () => {
      await q("select create_api_key($1, 'Zapier', 'hjb_abc123', $2, false)", [ORG, H("a")]);
      return q("select name, prefix from api_keys");
    });
    expect(rows).toEqual([{ name: "Zapier", prefix: "hjb_abc123" }]);
    await expect(asRole(db, ADMIN, () => q("select key_hash from api_keys"))).rejects.toThrow();
    await expect(asRole(db, STAFF, () => q("select create_api_key($1, 'x', 'hjb_zzz999', $2, false)", [ORG, H("b")]))).rejects.toThrow();
  });

  it("cannot make a key for another organization", async () => {
    await expect(asRole(db, ADMIN, () => q("select create_api_key($1, 'x', 'hjb_qqq111', $2, false)", [OTHER, H("c")]))).rejects.toThrow();
  });
});
