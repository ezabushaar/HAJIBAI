import { describe, expect, it } from "vitest";
import { addAnswer, addClosure, setWeeklyHours, updateGreeting, removeAnswer, type ApiAuth } from "../apps/dashboard/lib/server/api-data.js";

// A tiny stand-in for the database client: records every filter and write, returns one row.
function fakeDb() {
  const log: Array<[string, string, unknown]> = [];
  const chain = (table: string): Record<string, unknown> => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "neq", "gte", "order", "limit", "or"]) q[m] = (...a: unknown[]) => (log.push([table, m, a]), q);
    for (const m of ["update", "insert", "delete"]) q[m] = (...a: unknown[]) => (log.push([table, m, a]), q);
    q.maybeSingle = async () => ({ data: { id: "00000000-0000-0000-0000-000000000001", question: "q", answer: "a", greeting: "g" }, error: null });
    q.then = (res: (v: unknown) => unknown) => res({ data: [], error: null });
    return q;
  };
  return { log, db: { from: (t: string) => chain(t) } as never };
}
const ORG = "11111111-1111-1111-1111-111111111111";
const ID1 = "00000000-0000-0000-0000-000000000001";

describe("MCP setup tools", () => {
  it("refuse every change with a read-only key", async () => {
    const { db, log } = fakeDb();
    const a: ApiAuth = { orgId: ORG, canWrite: false, db };
    for (const r of [await addAnswer(a, { question: "Parking?", answer: "Free lot behind" }), await updateGreeting(a, { greeting: "Hi, I am an AI assistant." }), await removeAnswer(a, ID1)]) {
      expect(r).toMatchObject({ ok: false, error: "read_only_key" });
    }
    expect(log).toHaveLength(0);
  });

  it("keep the AI disclosure rule on greetings", async () => {
    const { db } = fakeDb();
    const r = await updateGreeting({ orgId: ORG, canWrite: true, db }, { greeting: "Thanks for calling Bayt Grill, how can I help?" });
    expect(r).toMatchObject({ ok: false, error: "bad_greeting" });
  });

  it("scope every write to the key's business and approve the owner's answer", async () => {
    const { db, log } = fakeDb();
    const r = await addAnswer({ orgId: ORG, canWrite: true, db }, { question: "Do you have parking?", answer: "Yes, free parking behind the building." });
    expect(r).toMatchObject({ ok: true });
    const ins = log.find(([, m]) => m === "insert")!;
    expect(ins[2]).toEqual([expect.objectContaining({ organization_id: ORG, approved: true })]);
  });

  it("check hours and dates before saving", async () => {
    const { db } = fakeDb();
    const a: ApiAuth = { orgId: ORG, canWrite: true, db };
    expect(await setWeeklyHours(a, { days: [{ day: "monday", opens: "17:00", closes: "09:00" }] })).toMatchObject({ ok: false, error: "bad_window" });
    expect(await setWeeklyHours(a, { days: [{ day: "someday", opens: "09:00", closes: "17:00" }] })).toMatchObject({ ok: false, error: "bad_window" });
    expect(await setWeeklyHours(a, { days: [{ day: "monday", opens: "09:00", closes: "17:00" }] })).toMatchObject({ ok: true });
    expect(await addClosure(a, { date: "2020-01-01" })).toMatchObject({ ok: false, error: "past_date" });
    expect(await addClosure(a, { date: "not a date" })).toMatchObject({ ok: false, error: "bad_date" });
  });
});
