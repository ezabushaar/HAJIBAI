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
    insert into services (organization_id, name, price) values ('${ORG_A}', 'Haircut', '$25');
  `);
});

describe("appointments, orders and the service menu", () => {
  it("the agent saves an appointment request and an order", async () => {
    await asServer(db, async () => {
      await q(`insert into messages (organization_id, body, kind, details) values
        ($1, 'Wants a haircut', 'appointment', '{"preferred_time": "Friday afternoon"}'),
        ($1, 'Pickup order', 'order', '{"items": [{"item": "Kunafa", "quantity": 2}], "pickup_time": "6 pm"}')`, [ORG_A]);
      expect(await q("select kind from messages order by kind")).toEqual([{ kind: "appointment" }, { kind: "order" }]);
    });
  });

  it("kinds and details are checked", async () => {
    expect(await fails(() => q("insert into messages (organization_id, body, kind) values ($1, 'x', 'invoice')", [ORG_A]))).toBe(true);
    expect(await fails(() => q("insert into messages (organization_id, body, details) values ($1, 'x', '[1]')", [ORG_A]))).toBe(true);
    expect(await fails(() => q(`insert into messages (organization_id, body, details) values ($1, 'x', jsonb_build_object('a', repeat('x', 5000)))`, [ORG_A]))).toBe(true);
  });

  it("owners edit their own menu; members read it; other organizations see nothing", async () => {
    await asRole(db, A_OWNER, async () => {
      await q("insert into services (organization_id, name, price) values ($1, 'Beard trim', 'from $10')", [ORG_A]);
      expect((await q("select name from services order by name")).map((r) => r.name)).toEqual(["Beard trim", "Haircut"]);
      expect(await q("select action from org_activity($1, null, 5)", [ORG_A])).toContainEqual({ action: "menu.changed" });
    });
    expect(await asRole(db, A_MEMBER, () => q("select name from services"))).toEqual([{ name: "Haircut" }]);
    expect(await asRole(db, A_MEMBER, () => fails(() => q("insert into services (organization_id, name) values ($1, 'x')", [ORG_A])))).toBe(true);
    expect(await asRole(db, B_OWNER, () => q("select name from services"))).toEqual([]);
    expect(await asRole(db, B_OWNER, () => fails(() => q("insert into services (organization_id, name) values ($1, 'x')", [ORG_A])))).toBe(true);
  });

  it("names and prices are checked", async () => {
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into services (organization_id, name) values ($1, '  ')", [ORG_A])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into services (organization_id, name, price) values ($1, 'x', repeat('9', 61))", [ORG_A])))).toBe(true);
  });

  it("the agent can read the menu", async () => {
    expect(await asServer(db, () => q("select name from services"))).toEqual([{ name: "Haircut" }]);
  });
});
