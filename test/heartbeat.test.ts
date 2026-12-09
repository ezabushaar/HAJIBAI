import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { ago, beatState } from "../apps/dashboard/lib/core/heartbeat.js";
import { asRole, asServer, makeDb } from "./pg.js";

describe("heartbeat wording", () => {
  it("says which happened last", () => {
    expect(beatState(null, null)).toBe("never");
    expect(beatState("2026-01-02T00:00:00Z", "2026-01-01T00:00:00Z")).toBe("ok");
    expect(beatState("2026-01-01T00:00:00Z", "2026-01-02T00:00:00Z")).toBe("failing");
    expect(beatState(null, "2026-01-02T00:00:00Z")).toBe("failing");
  });

  it("reads times in plain words", () => {
    const now = Date.parse("2026-01-10T12:00:00Z");
    expect(ago(null, now)).toBe("never");
    expect(ago("2026-01-10T11:59:30Z", now)).toBe("just now");
    expect(ago("2026-01-10T11:00:00Z", now)).toBe("60 minutes ago");
    expect(ago("2026-01-10T06:00:00Z", now)).toBe("6 hours ago");
    expect(ago("2026-01-09T00:00:00Z", now)).toBe("2 days ago");
  });
});

describe("heartbeat table", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await makeDb();
  });

  it("keeps the last success and the last failure apart", async () => {
    const rows = await asServer(db, async () => {
      await db.query("select beat('email', true)");
      await db.query("select beat('email', false, 'refused')");
      return (await db.query<{ ok: boolean; failed: boolean; note: string }>("select ok_at is not null as ok, fail_at is not null as failed, note from platform_heartbeats where name = 'email'")).rows;
    });
    expect(rows).toEqual([{ ok: true, failed: true, note: "refused" }]);
  });

  it("is closed to signed-in users", async () => {
    const fails = (sql: string) => asRole(db, "a1111111-0000-0000-0000-000000000001", () => db.query(sql).then(() => false, () => true));
    expect(await fails("select * from platform_heartbeats")).toBe(true);
    expect(await fails("select beat('email', true)")).toBe(true);
  });
});
