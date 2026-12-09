import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_MEMBER = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
const TZ = "America/Indiana/Indianapolis";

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
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A', 'a'), ('${ORG_B}', 'B', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_MEMBER}', 'member'), ('${ORG_B}', '${B_OWNER}', 'owner');
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG_A}', 'A', '${TZ}'), ('${ORG_B}', 'B', '${TZ}');
  `);
});

describe("call controls", () => {
  it("new settings start safe: transcripts off, 30 second silence, 15 minute calls", async () => {
    const [c] = await q("select transcripts_enabled, silence_seconds, max_call_minutes, goodbye, after_hours_greeting from receptionist_configs where organization_id = $1", [ORG_A]);
    expect(c).toEqual({ transcripts_enabled: false, silence_seconds: 30, max_call_minutes: 15, goodbye: "", after_hours_greeting: "" });
  });

  it("refuses limits outside the allowed range", async () => {
    expect(await fails(() => q("update receptionist_configs set silence_seconds = 5"))).toBe(true);
    expect(await fails(() => q("update receptionist_configs set max_call_minutes = 120"))).toBe(true);
    expect(await fails(() => q("update receptionist_configs set goodbye = repeat('x', 301)"))).toBe(true);
  });

  it("owners block numbers for their own organization; members and other organizations cannot", async () => {
    await asRole(db, A_OWNER, async () => {
      await q("insert into blocked_numbers (organization_id, e164, note) values ($1, '+13175550100', 'spam')", [ORG_A]);
      expect((await q("select e164 from blocked_numbers")).length).toBe(1);
    });
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into blocked_numbers (organization_id, e164) values ($1, '+13175550101')", [ORG_B])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into blocked_numbers (organization_id, e164) values ($1, 'not a number')", [ORG_A])))).toBe(true);
    expect(await asRole(db, A_MEMBER, () => fails(() => q("insert into blocked_numbers (organization_id, e164) values ($1, '+13175550102')", [ORG_A])))).toBe(true);
    await q("insert into blocked_numbers (organization_id, e164) values ($1, '+13175550100')", [ORG_A]);
    expect((await asRole(db, A_MEMBER, () => q("select e164 from blocked_numbers"))).length).toBe(1);
    expect(await asRole(db, B_OWNER, () => q("select e164 from blocked_numbers"))).toEqual([]);
  });

  it("call reasons are per organization and capped at 20", async () => {
    for (let i = 0; i < 20; i++) {
      await q("insert into call_reasons (organization_id, title, instructions, position) values ($1, $2, 'Ask for name.', $3)", [ORG_A, `Reason ${i}`, i]);
    }
    expect(await fails(() => q("insert into call_reasons (organization_id, title, instructions) values ($1, 'One more', 'x')", [ORG_A]))).toBe(true);
    expect((await asRole(db, A_MEMBER, () => q("select id from call_reasons"))).length).toBe(20);
    expect(await asRole(db, B_OWNER, () => q("select id from call_reasons"))).toEqual([]);
    expect(await asRole(db, A_MEMBER, () => fails(() => q("insert into call_reasons (organization_id, title, instructions) values ($1, 'x', 'y')", [ORG_A])))).toBe(true);
  });

  it("the voice agent can read both lists and save a transcript on its call", async () => {
    expect((await asServer(db, () => q("select e164 from blocked_numbers where organization_id = $1", [ORG_A]))).length).toBe(1);
    expect((await asServer(db, () => q("select id from call_reasons where organization_id = $1", [ORG_A]))).length).toBe(20);
    await asServer(db, async () => {
      const [call] = await q<{ id: string }>("insert into calls (organization_id, caller_e164) values ($1, '+13175550199') returning id", [ORG_A]);
      await q("update calls set transcript = $2::jsonb, summary = 'Asked about Jumuah.', ended_reason = 'caller_hung_up' where id = $1", [
        call!.id,
        JSON.stringify([{ role: "assistant", text: "Hello" }]),
      ]);
      expect((await q("select summary from calls where id = $1", [call!.id]))[0]).toEqual({ summary: "Asked about Jumuah." });
    });
    await q("insert into calls (organization_id, caller_e164, summary) values ($1, '+13175550199', 'Asked about Jumuah.')", [ORG_A]);
    expect(await asRole(db, A_MEMBER, () => q("select caller_e164, summary from calls"))).toEqual([{ caller_e164: "+13175550199", summary: "Asked about Jumuah." }]);
    expect(await asRole(db, B_OWNER, () => q("select id from calls"))).toEqual([]);
  });
});
