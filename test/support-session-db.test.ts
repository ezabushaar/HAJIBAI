import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const STAFF = "c3333333-0000-0000-0000-000000000003"; // HAJIB support, no membership anywhere
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);
const callsSeen = (who: string) => asRole(db, who, async () => (await q<{ n: number }>("select count(*)::int as n from calls"))[0]!.n);

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_B}', '${B_OWNER}', 'owner');
    insert into calls (organization_id) values ('${ORG_A}'), ('${ORG_A}'), ('${ORG_B}');
  `);
});

describe("support sessions", () => {
  it("staff see nothing without a session", async () => {
    expect(await callsSeen(STAFF)).toBe(0);
  });

  it("an open session shows that one business only, and closes when it ends or expires", async () => {
    await db.query("insert into support_sessions (id, organization_id, staff_user_id, staff_email, reason, expires_at) values ('dddddddd-0000-4000-8000-000000000001', $1, $2, 'staff@hajib.ai', 'checking emails', now() + interval '60 minutes')", [ORG_A, STAFF]);
    expect(await callsSeen(STAFF)).toBe(2);
    await db.query("update support_sessions set expires_at = now() - interval '1 second', started_at = now() - interval '2 minutes' where id = 'dddddddd-0000-4000-8000-000000000001'");
    expect(await callsSeen(STAFF)).toBe(0);
    await db.query("insert into support_sessions (id, organization_id, staff_user_id, staff_email, reason, expires_at, ended_at) values ('dddddddd-0000-4000-8000-000000000002', $1, $2, 'staff@hajib.ai', 'ended one', now() + interval '60 minutes', now())", [ORG_A, STAFF]);
    expect(await callsSeen(STAFF)).toBe(0);
  });

  it("support never gets owner or admin powers", async () => {
    await db.query("insert into support_sessions (id, organization_id, staff_user_id, staff_email, reason, expires_at) values ('dddddddd-0000-4000-8000-000000000003', $1, $2, 'staff@hajib.ai', 'help', now() + interval '60 minutes')", [ORG_A, STAFF]);
    const adminOrgs = await asRole(db, STAFF, () => q("select private.admin_org_ids()"));
    expect(adminOrgs).toEqual([]);
    expect(await asRole(db, STAFF, () => fails(() => q("insert into support_sessions (organization_id, staff_user_id, staff_email, reason, expires_at) values ($1, $2, 'x@y.z', 'self', now() + interval '1 hour')", [ORG_B, STAFF])))).toBe(true);
    expect(await asRole(db, STAFF, () => fails(() => q("update support_sessions set expires_at = now() + interval '9 hours'")))).toBe(true);
  });

  it("the business's owner sees the sessions; other businesses do not; sessions cannot exceed an hour", async () => {
    const mine = await asRole(db, A_OWNER, () => q("select reason from support_sessions"));
    expect(mine.length).toBeGreaterThan(0);
    expect(await asRole(db, B_OWNER, () => q("select reason from support_sessions"))).toEqual([]);
    expect(await fails(() => q("insert into support_sessions (organization_id, staff_user_id, staff_email, reason, expires_at) values ($1, $2, 'x@y.z', 'too long', now() + interval '3 hours')", [ORG_A, STAFF]))).toBe(true);
  });
});
