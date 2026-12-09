import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_MEMBER}', 'member'), ('${ORG_B}', '${B_OWNER}', 'owner');
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG_A}', 'A', 'UTC'), ('${ORG_B}', 'B', 'UTC');
  `);
});

describe("callers, tags and webhook", () => {
  it("the agent counts calls and fills a name only once", async () => {
    await asServer(db, async () => {
      await q("select public.record_caller($1, '+13175550100')", [ORG_A]);
      await q("select public.record_caller($1, '+13175550100', 'Ahmed')", [ORG_A]);
      await q("select public.record_caller($1, '+13175550100', 'Someone else')", [ORG_A]);
      await q("select public.record_caller($1, '+13175550100')", [ORG_A]);
      expect(await q("select name, call_count from callers")).toEqual([{ name: "Ahmed", call_count: 2 }]);
    });
  });

  it("browsers cannot call record_caller", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("select public.record_caller($1, '+1')", [ORG_A])))).toBe(true);
  });

  it("owners rename and note callers of their own organization only", async () => {
    await q("select public.record_caller($1, '+13175550199', 'Sara')", [ORG_A]);
    await asRole(db, A_OWNER, async () => {
      await q("update callers set name = 'Sara K', notes = 'Wholesale buyer'");
      expect(await q("select name, notes from callers")).toEqual([{ name: "Sara K", notes: "Wholesale buyer" }]);
    });
    expect(await asRole(db, A_OWNER, () => fails(() => q("update callers set call_count = 99")))).toBe(true);
    expect(await asRole(db, A_MEMBER, async () => (await q("update callers set name = 'x' returning id")).length)).toBe(0);
    expect(await asRole(db, B_OWNER, () => q("select id from callers"))).toEqual([]);
  });

  it("owners tag contacts; tags stay short, lower case and few", async () => {
    await asRole(db, A_OWNER, async () => {
      await q("update callers set tags = array['vip','wholesale'] where e164 = '+13175550199'");
      expect(await q("select tags from callers where e164 = '+13175550199'")).toEqual([{ tags: ["vip", "wholesale"] }]);
    });
    expect(await asRole(db, A_OWNER, () => fails(() => q("update callers set tags = array['VIP'] where e164 = '+13175550199'")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("update callers set tags = array['']")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q(`update callers set tags = array[${Array.from({ length: 11 }, (_, i) => `'t${i}'`).join(",")}]`)))).toBe(true);
    expect(await asRole(db, A_MEMBER, async () => (await q("update callers set tags = array['x'] returning id")).length)).toBe(0);
  });

  it("tags are limited to the known set", async () => {
    await q("insert into calls (organization_id, tags) values ($1, array['new_lead','urgent'])", [ORG_A]);
    expect(await fails(() => q("insert into calls (organization_id, tags) values ($1, array['vip'])", [ORG_A]))).toBe(true);
  });

  it("the webhook must be an https address", async () => {
    await q("update receptionist_configs set webhook_url = 'https://hooks.zapier.com/hooks/catch/1/abc' where organization_id = $1", [ORG_A]);
    expect(await fails(() => q("update receptionist_configs set webhook_url = 'http://example.com' where organization_id = $1", [ORG_A]))).toBe(true);
    expect(await fails(() => q("update receptionist_configs set webhook_url = 'javascript:alert(1)' where organization_id = $1", [ORG_A]))).toBe(true);
  });
});
