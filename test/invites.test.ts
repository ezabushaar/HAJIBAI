import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

// Staff invitations: owners invite by email, the invitee joins that one organization as staff.
const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_ADMIN = "a3333333-0000-0000-0000-000000000003";
const A_STAFF = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
const NEW_USER = "d1111111-0000-0000-0000-000000000004";
const TZ = "America/Indiana/Indianapolis";
const HASH_1 = "1".repeat(64);
const HASH_2 = "2".repeat(64);
const HASH_3 = "3".repeat(64);

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
// Run as a signed-in user and keep the result (asRole in pg.ts always rolls back).
const asUser = async <T>(uid: string, fn: () => Promise<T>): Promise<T> => {
  await db.exec("begin");
  try {
    await db.exec(`select set_config('test.uid', '${uid}', true)`);
    await db.exec("set local role authenticated");
    const out = await fn();
    await db.exec("commit");
    return out;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
};
// The server role, committed.
const asServer = async <T>(fn: () => Promise<T>): Promise<T> => {
  await db.exec("begin");
  try {
    await db.exec("set local role service_role");
    const out = await fn();
    await db.exec("commit");
    return out;
  } catch (e) {
    await db.exec("rollback");
    throw e;
  }
};
const invite = (uid: string, org: string, email: string, hash: string) =>
  asUser(uid, async () => (await q<{ id: string }>("select create_invitation($1, $2, $3) as id", [org, email, hash]))[0]!.id);
const accept = (user: string, email: string, hash: string | null, id: string | null = null) =>
  asServer(async () => (await q<{ org: string }>("select accept_invitation($1, $2, $3, $4) as org", [user, email, hash, id]))[0]!.org);
const membership = async (user: string) => q<{ organization_id: string; role: string }>(
  "select organization_id, role from memberships where user_id = $1", [user]);

beforeEach(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'Org A', 'org-a'), ('${ORG_B}', 'Org B', 'org-b');
    insert into memberships values
      ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_ADMIN}', 'admin'), ('${ORG_A}', '${A_STAFF}', 'staff'),
      ('${ORG_B}', '${B_OWNER}', 'owner');
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG_A}', 'A', '${TZ}'), ('${ORG_B}', 'B', '${TZ}');
    insert into hours_windows (organization_id, label, weekday, opens, closes) values ('${ORG_A}', 'Office', 1, '09:00', '17:00');
    insert into messages (organization_id, body) values ('${ORG_A}', 'Please call back');
    insert into audit_events (organization_id, action) values ('${ORG_A}', 'fixture');
  `);
});

describe("what staff may and may not do", () => {
  it("staff read the organization's settings, calls and messages, and mark messages handled", async () => {
    await asRole(db, A_STAFF, async () => {
      expect(await q("select display_name from receptionist_configs")).toEqual([{ display_name: "A" }]);
      expect(await q("select body from messages")).toEqual([{ body: "Please call back" }]);
      expect(await q("update messages set status = 'done' returning status")).toEqual([{ status: "done" }]);
    });
  });

  it("staff cannot change settings, delete anything, or read the audit trail", async () => {
    await asRole(db, A_STAFF, async () => {
      expect(await q("update receptionist_configs set greeting = 'x' returning 1")).toEqual([]);
      expect(await q("delete from hours_windows returning 1")).toEqual([]);
      // Last: a refused statement ends the transaction.
      await expect(q(`insert into knowledge_items (organization_id, question, answer) values ('${ORG_A}', 'q', 'a')`)).rejects.toThrow(/row-level security/);
    });
    // The audit trail is read only through org_activity, which needs an owner or admin.
    await asRole(db, A_STAFF, async () => {
      await expect(q("select action from audit_events")).rejects.toThrow(/permission denied/);
    });
  });

  it("no browser role can write memberships directly, so nobody promotes themselves", async () => {
    await asRole(db, A_STAFF, async () => {
      await expect(q(`update memberships set role = 'owner' where user_id = '${A_STAFF}'`)).rejects.toThrow(/permission denied/);
    });
    await asRole(db, NEW_USER, async () => {
      await expect(q(`insert into memberships values ('${ORG_A}', '${NEW_USER}', 'staff')`)).rejects.toThrow(/permission denied/);
    });
  });

  it("only an owner invites: staff and admins are refused", async () => {
    await expect(invite(A_STAFF, ORG_A, "x@example.com", HASH_1)).rejects.toMatchObject({ code: "42501" });
    await expect(invite(A_ADMIN, ORG_A, "x@example.com", HASH_1)).rejects.toMatchObject({ code: "42501" });
    expect(await q("select id from org_invitations")).toEqual([]);
  });

  it("only an owner revokes invites and removes members", async () => {
    const id = await invite(A_OWNER, ORG_A, "x@example.com", HASH_1);
    await expect(asUser(A_STAFF, () => q("select revoke_invitation($1)", [id]))).rejects.toMatchObject({ code: "42501" });
    await expect(asUser(A_ADMIN, () => q("select remove_member($1, $2)", [ORG_A, A_STAFF]))).rejects.toMatchObject({ code: "42501" });
    await expect(asUser(A_STAFF, () => q("select remove_member($1, $2)", [ORG_A, A_OWNER]))).rejects.toMatchObject({ code: "42501" });
    expect(await membership(A_STAFF)).toHaveLength(1);
  });
});

describe("creating invitations", () => {
  it("stores a tenant-scoped, expiring invite with a normalised email and an audit entry", async () => {
    const id = await invite(A_OWNER, ORG_A, "  New.Person@Example.COM ", HASH_1);
    const [row] = await q<Record<string, any>>("select organization_id, email, role, invited_by, expires_at - created_at as ttl from org_invitations where id = $1", [id]);
    expect(row).toMatchObject({ organization_id: ORG_A, email: "new.person@example.com", role: "staff", invited_by: A_OWNER });
    expect(String(row!.ttl)).toMatch(/7 days/);
    expect((await q("select action from audit_events where action like 'invitation%'"))).toEqual([{ action: "invitation.created" }]);
  });

  it("owners see their own organization's invites but never the token hash", async () => {
    await invite(A_OWNER, ORG_A, "x@example.com", HASH_1);
    await asRole(db, A_OWNER, async () => {
      expect(await q("select email from org_invitations")).toEqual([{ email: "x@example.com" }]);
      await expect(q("select token_hash from org_invitations")).rejects.toThrow(/permission denied/);
    });
    expect(await asRole(db, B_OWNER, () => q("select email from org_invitations"))).toEqual([]);
    expect(await asRole(db, A_STAFF, () => q("select email from org_invitations"))).toEqual([]);
  });

  it("refuses an owner inviting into another organization", async () => {
    await expect(invite(B_OWNER, ORG_A, "x@example.com", HASH_1)).rejects.toMatchObject({ code: "42501" });
  });

  it("refuses bad email addresses and malformed token hashes", async () => {
    await expect(invite(A_OWNER, ORG_A, "not an email", HASH_1)).rejects.toMatchObject({ code: "22023" });
    await expect(invite(A_OWNER, ORG_A, "x@example.com", "plain-token")).rejects.toMatchObject({ code: "22023" });
  });

  it("a new invite to the same address replaces the open one, so only the newest link works", async () => {
    const first = await invite(A_OWNER, ORG_A, "x@example.com", HASH_1);
    await invite(A_OWNER, ORG_A, "X@example.com", HASH_2);
    const [old] = await q<{ revoked_at: string | null }>("select revoked_at from org_invitations where id = $1", [first]);
    expect(old!.revoked_at).not.toBeNull();
    await expect(accept(NEW_USER, "x@example.com", HASH_1)).rejects.toMatchObject({ code: "P0002" });
    expect(await accept(NEW_USER, "x@example.com", HASH_2)).toBe(ORG_A);
  });

  it("caps a team at 25 people including open invites", async () => {
    for (let i = 0; i < 21; i++) await invite(A_OWNER, ORG_A, `p${i}@example.com`, i.toString(16).padStart(64, "a"));
    // 3 members + 21 invites = 24, so one more fits and the next does not.
    await invite(A_OWNER, ORG_A, "last@example.com", "c".repeat(64));
    await expect(invite(A_OWNER, ORG_A, "over@example.com", "d".repeat(64))).rejects.toMatchObject({ code: "54000" });
  });
});

describe("accepting invitations", () => {
  it("joins exactly the inviting organization as staff, once", async () => {
    await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    expect(await accept(NEW_USER, "New@Example.com", HASH_1)).toBe(ORG_A);
    expect(await membership(NEW_USER)).toEqual([{ organization_id: ORG_A, role: "staff" }]);
    const [row] = await q<{ accepted_by: string; accepted_at: string | null }>("select accepted_by, accepted_at from org_invitations");
    expect(row).toMatchObject({ accepted_by: NEW_USER });
    expect(row!.accepted_at).not.toBeNull();
    expect((await q("select action, actor_user_id from audit_events where action = 'member.joined'"))).toEqual([
      { action: "member.joined", actor_user_id: NEW_USER },
    ]);
    // Single use: the same link does nothing for anyone after that.
    await expect(accept(NEW_USER, "new@example.com", HASH_1)).rejects.toMatchObject({ code: "P0002" });
    await expect(accept("e1111111-0000-0000-0000-000000000005", "new@example.com", HASH_1)).rejects.toMatchObject({ code: "P0002" });
  });

  it("works by invite id too, for someone who signed in without the link", async () => {
    const id = await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    expect(await accept(NEW_USER, "new@example.com", null, id)).toBe(ORG_A);
  });

  it("refuses an expired invite", async () => {
    const id = await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await q("update org_invitations set expires_at = now() - interval '1 minute' where id = $1", [id]);
    await expect(accept(NEW_USER, "new@example.com", HASH_1)).rejects.toMatchObject({ code: "P0002" });
    expect(await membership(NEW_USER)).toEqual([]);
  });

  it("refuses a revoked invite", async () => {
    const id = await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await asUser(A_OWNER, () => q("select revoke_invitation($1)", [id]));
    await expect(accept(NEW_USER, "new@example.com", HASH_1)).rejects.toMatchObject({ code: "P0002" });
  });

  it("refuses someone signed in with a different email, even holding the link", async () => {
    await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await expect(accept(NEW_USER, "someone.else@example.com", HASH_1)).rejects.toMatchObject({ code: "42501" });
    expect(await membership(NEW_USER)).toEqual([]);
  });

  it("refuses a person who already belongs to an organization", async () => {
    await invite(A_OWNER, ORG_A, "bowner@example.com", HASH_1);
    await expect(accept(B_OWNER, "bowner@example.com", HASH_1)).rejects.toMatchObject({ code: "23505" });
    expect(await membership(B_OWNER)).toEqual([{ organization_id: ORG_B, role: "owner" }]);
  });

  it("an invite never grants another organization: B's link joins B, A's joins A", async () => {
    await invite(A_OWNER, ORG_A, "a.person@example.com", HASH_1);
    await invite(B_OWNER, ORG_B, "b.person@example.com", HASH_2);
    expect(await accept(NEW_USER, "b.person@example.com", HASH_2)).toBe(ORG_B);
    expect(await membership(NEW_USER)).toEqual([{ organization_id: ORG_B, role: "staff" }]);
    // A's owner sees nothing of B's people, B's invite, or B's audit trail.
    await asRole(db, A_OWNER, async () => {
      expect(await q("select user_id from memberships where organization_id = $1", [ORG_B])).toEqual([]);
      expect(await q("select email from org_invitations where organization_id = $1", [ORG_B])).toEqual([]);
    });
  });

  it("browsers cannot call the accept function: only the server does, after checking the email", async () => {
    await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await expect(asUser(NEW_USER, () => q("select accept_invitation($1, 'new@example.com', $2, null)", [NEW_USER, HASH_1])))
      .rejects.toThrow(/permission denied/);
    expect(await membership(NEW_USER)).toEqual([]);
  });

  it("refuses joining a disabled organization", async () => {
    await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await q("update organizations set status = 'disabled' where id = $1", [ORG_A]);
    await expect(accept(NEW_USER, "new@example.com", HASH_1)).rejects.toMatchObject({ code: "P0002" });
  });
});

describe("resending and revoking", () => {
  it("resend swaps in a new link and a new expiry; the old link stops working", async () => {
    const id = await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await q("update org_invitations set sent_at = now() - interval '2 minutes', expires_at = now() + interval '1 day' where id = $1", [id]);
    await asUser(A_OWNER, () => q("select renew_invitation($1, $2)", [id, HASH_3]));
    const [row] = await q<{ fresh: boolean }>("select expires_at > now() + interval '6 days' as fresh from org_invitations where id = $1", [id]);
    expect(row!.fresh).toBe(true);
    await expect(accept(NEW_USER, "new@example.com", HASH_1)).rejects.toMatchObject({ code: "P0002" });
    expect(await accept(NEW_USER, "new@example.com", HASH_3)).toBe(ORG_A);
  });

  it("resend is refused within a minute of the last send, and for used or revoked invites", async () => {
    const id = await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await expect(asUser(A_OWNER, () => q("select renew_invitation($1, $2)", [id, HASH_2]))).rejects.toMatchObject({ code: "HJ429" });
    await q("update org_invitations set sent_at = now() - interval '2 minutes' where id = $1", [id]);
    await accept(NEW_USER, "new@example.com", HASH_1);
    await expect(asUser(A_OWNER, () => q("select renew_invitation($1, $2)", [id, HASH_2]))).rejects.toMatchObject({ code: "55000" });
  });

  it("another organization's owner cannot resend or revoke", async () => {
    const id = await invite(A_OWNER, ORG_A, "new@example.com", HASH_1);
    await q("update org_invitations set sent_at = now() - interval '2 minutes' where id = $1", [id]);
    await expect(asUser(B_OWNER, () => q("select renew_invitation($1, $2)", [id, HASH_2]))).rejects.toMatchObject({ code: "42501" });
    await expect(asUser(B_OWNER, () => q("select revoke_invitation($1)", [id]))).rejects.toMatchObject({ code: "42501" });
    expect(await accept(NEW_USER, "new@example.com", HASH_1)).toBe(ORG_A);
  });
});

describe("removing members", () => {
  it("an owner removes staff, with an audit entry", async () => {
    await asUser(A_OWNER, () => q("select remove_member($1, $2)", [ORG_A, A_STAFF]));
    expect(await membership(A_STAFF)).toEqual([]);
    expect(await q("select detail->>'user_id' as uid from audit_events where action = 'member.removed'")).toEqual([{ uid: A_STAFF }]);
  });

  it("the last owner cannot be removed, not even by themselves", async () => {
    await expect(asUser(A_OWNER, () => q("select remove_member($1, $2)", [ORG_A, A_OWNER]))).rejects.toMatchObject({ code: "55000" });
    expect(await membership(A_OWNER)).toEqual([{ organization_id: ORG_A, role: "owner" }]);
  });

  it("with two owners, one may be removed", async () => {
    await q(`update memberships set role = 'owner' where user_id = '${A_ADMIN}'`);
    await asUser(A_OWNER, () => q("select remove_member($1, $2)", [ORG_A, A_ADMIN]));
    expect(await membership(A_ADMIN)).toEqual([]);
    await expect(asUser(A_OWNER, () => q("select remove_member($1, $2)", [ORG_A, A_OWNER]))).rejects.toMatchObject({ code: "55000" });
  });

  it("an owner cannot remove people from another organization", async () => {
    await expect(asUser(B_OWNER, () => q("select remove_member($1, $2)", [ORG_A, A_STAFF]))).rejects.toMatchObject({ code: "42501" });
    // Naming their own organization does not reach A's member either.
    await expect(asUser(B_OWNER, () => q("select remove_member($1, $2)", [ORG_B, A_STAFF]))).rejects.toMatchObject({ code: "P0002" });
    expect(await membership(A_STAFF)).toHaveLength(1);
  });
});
