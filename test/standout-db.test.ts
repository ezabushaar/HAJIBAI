import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";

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

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner');
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG_A}', 'A', 'UTC');
    insert into messages (organization_id, body) values ('${ORG_A}', 'call me');
  `);
});

describe("standout features in the database", () => {
  it("new settings start safe: listening off, briefing on, orders off, no revenue numbers", async () => {
    const [c] = await q("select live_listen, morning_briefing, orders_enabled, job_value_cents, close_rate, prayer_city from receptionist_configs");
    expect(c).toEqual({ live_listen: false, morning_briefing: true, orders_enabled: false, job_value_cents: 0, close_rate: 0, prayer_city: "" });
    expect(await fails(() => q("update receptionist_configs set close_rate = 150"))).toBe(true);
    expect(await fails(() => q("update receptionist_configs set job_value_cents = -1"))).toBe(true);
  });

  it("accepts the new tags and refuses unknown ones", async () => {
    await q("insert into calls (organization_id, tags) values ($1, '{complaint,order}')", [ORG_A]);
    expect(await fails(() => q("insert into calls (organization_id, tags) values ($1, '{vip}')", [ORG_A]))).toBe(true);
  });

  it("stamps when a message was done, and clears it when reopened, even from the owner's own update", async () => {
    const done = await asRole(db, A_OWNER, async () => {
      await q("update messages set status = 'done'");
      return q<{ done_at: string | null }>("select done_at from messages");
    });
    expect(done[0]!.done_at).not.toBeNull();
    const reopened = await asRole(db, A_OWNER, async () => {
      await q("update messages set status = 'done'");
      await q("update messages set status = 'seen'");
      return q<{ done_at: string | null }>("select done_at from messages");
    });
    expect(reopened[0]!.done_at).toBeNull();
  });
});
