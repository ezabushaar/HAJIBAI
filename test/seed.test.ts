import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeDb } from "./pg.js";

// The demo seed must keep loading as the schema changes, and must only use fictional numbers.
describe("demo seed", () => {
  const sql = readFileSync("supabase/seed/demo.sql", "utf8");

  it("loads on top of every migration", async () => {
    const db = await makeDb();
    await db.exec(sql);
    expect((await db.query<{ n: number }>("select count(*)::int as n from calls")).rows[0]?.n).toBe(3);
  });

  it("uses only 555-01xx phone numbers", () => {
    const numbers = sql.match(/\+1\d{10}/g) ?? [];
    expect(numbers.length).toBeGreaterThan(0);
    for (const n of numbers) expect(n).toMatch(/^\+1\d{3}55501\d{2}$/);
  });
});
