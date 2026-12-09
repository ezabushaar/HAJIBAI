import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner');
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG_A}', 'A', 'UTC');
    insert into calls (organization_id, room_name) values ('${ORG_A}', 'room-1');
  `);
});

describe("agent quality columns", () => {
  it("the agent saves the reply time and the complaint tag", async () => {
    await asServer(db, async () => {
      await q("update calls set reply_ms = 850, tags = array['complaint','urgent']");
      expect(await q("select reply_ms, tags from calls")).toEqual([{ reply_ms: 850, tags: ["complaint", "urgent"] }]);
    });
  });

  it("reply time and tags are checked", async () => {
    expect(await fails(() => q("update calls set reply_ms = -1"))).toBe(true);
    expect(await fails(() => q("update calls set reply_ms = 700000"))).toBe(true);
    expect(await fails(() => q("update calls set tags = array['angry']"))).toBe(true);
  });

  it("owners set the language choice and their word list", async () => {
    await asRole(db, A_OWNER, async () => {
      await q("update receptionist_configs set languages = array['ar'], vocabulary = 'Kunafa, Zaatar'");
      expect(await q("select languages, vocabulary from receptionist_configs")).toEqual([{ languages: ["ar"], vocabulary: "Kunafa, Zaatar" }]);
    });
  });

  it("only English and Arabic, one or both", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("update receptionist_configs set languages = array['fr']")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("update receptionist_configs set languages = array[]::text[]")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q(`update receptionist_configs set vocabulary = repeat('x', 1001)`)))).toBe(true);
  });
});
