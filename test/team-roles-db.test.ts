import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG = "aaaaaaaa-0000-0000-0000-0000000000c1";
const OWNER = "a1111111-0000-0000-0000-0000000000c1";
const STAFF = "a1111111-0000-0000-0000-0000000000c2";

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG}', 'R', 'roles-r');
    insert into memberships values ('${ORG}', '${OWNER}', 'owner'), ('${ORG}', '${STAFF}', 'staff');
  `);
});

describe("team roles", () => {
  it("an owner promotes staff to admin; staff cannot change roles", async () => {
    const role = await asRole(db, OWNER, async () => {
      await q("select change_member_role($1, $2, 'admin')", [ORG, STAFF]);
      return (await q<{ role: string }>("select role from memberships where user_id = $1", [STAFF]))[0]!.role;
    });
    expect(role).toBe("admin");
    await expect(asRole(db, STAFF, () => q("select change_member_role($1, $2, 'owner')", [ORG, STAFF]))).rejects.toThrow();
  });

  it("the last owner cannot be demoted", async () => {
    await expect(asRole(db, OWNER, () => q("select change_member_role($1, $2, 'staff')", [ORG, OWNER]))).rejects.toThrow(/last owner/);
  });

  it("invites as admin, never as owner", async () => {
    const role = await asRole(db, OWNER, async () => {
      const [r] = await q<{ id: string }>("select create_invitation_as($1, 'new@x.com', $2, 'admin') as id", [ORG, "a".repeat(64)]);
      await q("reset role");
      return (await q<{ role: string }>("select role from org_invitations where id = $1", [r!.id]))[0]!.role;
    });
    expect(role).toBe("admin");
    await expect(asRole(db, OWNER, () => q("select create_invitation_as($1, 'o@x.com', $2, 'owner')", [ORG, "b".repeat(64)]))).rejects.toThrow();
  });
});
