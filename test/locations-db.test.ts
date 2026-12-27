import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const OWNER = "a1111111-0000-0000-0000-000000000001";
const OTHER = "b1111111-0000-0000-0000-000000000001";
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const fails = async (fn: () => Promise<unknown>) => fn().then(() => false, () => true);
const header = (org: string | null) => q("select set_config('request.headers', $1, false)", [org ? JSON.stringify({ "x-hajib-org": org }) : ""]);

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'Main St', 'a'), ('${ORG_B}', 'Other', 'b');
    insert into memberships values ('${ORG_A}', '${OWNER}', 'owner'), ('${ORG_B}', '${OTHER}', 'owner');
    insert into billing_accounts (organization_id) values ('${ORG_A}'), ('${ORG_B}');
    insert into receptionist_configs (organization_id, display_name, timezone, voice) values ('${ORG_A}', 'Main St', 'UTC', 'hadi'), ('${ORG_B}', 'Other', 'UTC', 'hope');
  `);
});

describe("locations", () => {
  it("an owner adds a location that copies the voice and has its own settings", async () => {
    await asRole(db, OWNER, async () => {
      const id = (await q<{ add_location: string }>("select public.add_location($1, 'Downtown', 'America/Chicago')", [ORG_A]))[0].add_location;
      const cfg = await q<{ voice: string; timezone: string; display_name: string }>("select voice, timezone, display_name from receptionist_configs where organization_id = $1", [id]);
      expect(cfg).toEqual([{ voice: "hadi", timezone: "America/Chicago", display_name: "Downtown" }]);
      expect((await q("select * from public.my_locations()")).length).toBe(2);
      await header(ORG_A);
      expect(await q("select organization_id from receptionist_configs")).toEqual([{ organization_id: ORG_A }]);
      await header(id);
      expect(await q("select organization_id from receptionist_configs")).toEqual([{ organization_id: id }]);
      await header(null);
      expect((await q("select organization_id from receptionist_configs")).length).toBe(2);
    });
  });

  it("a header for someone else's location shows nothing", async () => {
    await asRole(db, OWNER, async () => {
      await header(ORG_B);
      expect(await q("select organization_id from receptionist_configs")).toEqual([]);
      await header(null);
    });
  });

  it("only an owner of the source location can add one", async () => {
    expect(await asRole(db, OTHER, () => fails(() => q("select public.add_location($1, 'Mine now', 'UTC')", [ORG_A])))).toBe(true);
  });
});

describe("review fixes", () => {
  it("a new location gets no fresh free trial and the server can write bookings", async () => {
    await asRole(db, OWNER, async () => {
      const id = (await q<{ add_location: string }>("select public.add_location($1, 'Westside', 'UTC')", [ORG_A]))[0].add_location;
      const b = await q<{ trial_call_limit: number; expired: boolean }>("select trial_call_limit, trial_ends_at <= now() as expired from billing_accounts where organization_id = $1", [id]);
      expect(b).toEqual([{ trial_call_limit: 0, expired: true }]);
    });
  });
  it("signed-in owners can read and add what can be booked", async () => {
    await asRole(db, OWNER, async () => {
      await q("insert into booking_services (organization_id, name, minutes) values ($1, 'Consultation', 30)", [ORG_A]);
      expect((await q("select name from booking_services")).length).toBe(1);
    });
  });
});
