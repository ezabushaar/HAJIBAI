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
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG_A}', 'A', 'America/Indiana/Indianapolis');
    insert into calls (organization_id, started_at, tags) values ('${ORG_A}', now() - interval '2 hours', '{urgent}'), ('${ORG_A}', now() - interval '3 hours', '{}'), ('${ORG_A}', now() - interval '3 days', '{}');
    insert into messages (organization_id, caller_name, body) values ('${ORG_A}', 'Sam', 'Call me');
    insert into notification_prefs (organization_id, user_id, call_email, daily_digest) values ('${ORG_B}', '${B_OWNER}', 'urgent', true);
  `);
});

describe("notification choices", () => {
  it("a person saves and reads only their own choices", async () => {
    await asRole(db, A_MEMBER, async () => {
      await q("insert into notification_prefs (organization_id, user_id, call_email, daily_digest) values ($1, $2, 'urgent', true)", [ORG_A, A_MEMBER]);
      expect(await q("select user_id, call_email, daily_digest from notification_prefs")).toEqual([{ user_id: A_MEMBER, call_email: "urgent", daily_digest: true }]);
    });
  });

  it("cannot write a teammate's or another organization's row", async () => {
    expect(await asRole(db, A_MEMBER, () => fails(() => q("insert into notification_prefs (organization_id, user_id) values ($1, $2)", [ORG_A, A_OWNER])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into notification_prefs (organization_id, user_id) values ($1, $2)", [ORG_B, A_OWNER])))).toBe(true);
    const changed = await asRole(db, A_OWNER, () => q("update notification_prefs set call_email = 'none' where user_id = $1 returning 1", [B_OWNER]));
    expect(changed).toEqual([]);
  });

  it("rejects unknown choices and cannot mark a digest as sent", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into notification_prefs (organization_id, user_id, call_email) values ($1, $2, 'loud')", [ORG_A, A_OWNER])))).toBe(true);
    const rows = await asRole(db, A_OWNER, () =>
      q<{ digest_sent_on: string | null }>("insert into notification_prefs (organization_id, user_id, digest_sent_on) values ($1, $2, current_date) returning digest_sent_on", [ORG_A, A_OWNER]),
    );
    expect(rows[0]!.digest_sent_on).toBeNull();
  });

  it("only the server can list digests, with counts from the organization's own rows", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("select * from digests_due(10)")))).toBe(true);
    await db.exec(`insert into notification_prefs (organization_id, user_id, daily_digest) values ('${ORG_A}', '${A_OWNER}', true)`);
    const rows = await asServer(db, () => q("select organization_id, calls, urgent, new_messages, timezone from digests_due(10) order by organization_id"));
    expect(rows).toEqual([
      { organization_id: ORG_A, calls: 2, urgent: 1, new_messages: 1, timezone: "America/Indiana/Indianapolis" },
      { organization_id: ORG_B, calls: 0, urgent: 0, new_messages: 0, timezone: "UTC" },
    ]);
    await db.exec(`update notification_prefs set digest_sent_on = current_date where organization_id = '${ORG_A}'`);
    const after = await asServer(db, () => q("select organization_id from digests_due(10)"));
    expect(after).toEqual([{ organization_id: ORG_B }]);
  });

  it("leaving the organization removes the choices", async () => {
    await db.exec(`delete from memberships where organization_id = '${ORG_A}' and user_id = '${A_OWNER}'`);
    expect(await q("select 1 from notification_prefs where user_id = $1", [A_OWNER])).toEqual([]);
  });
});
