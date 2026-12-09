import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, asServer, makeDb } from "./pg.js";

// Outbound calling in the database (migration 0025): the caller ID is always the organization's own
// number, members read only their own attempts, the do-not-call request lands in the right
// organization, and the facts the server decides on are scoped to one organization.
const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const A_OWNER = "a1111111-0000-0000-0000-000000000001";
const A_STAFF = "a2222222-0000-0000-0000-000000000002";
const B_OWNER = "b1111111-0000-0000-0000-000000000001";
const A_NUM = "+13175550100";
const B_NUM = "+13175550200";
const PERSON = "+13175550111";

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
// Inside a transaction (asRole, asServer) a failed statement is rolled back to a savepoint, so the
// next check still runs.
const fails = async (fn: () => Promise<unknown>) => {
  await db.exec("savepoint check_fails");
  try {
    await fn();
  } catch {
    await db.exec("rollback to savepoint check_fails");
    return true;
  }
  await db.exec("release savepoint check_fails");
  return false;
};
const insertRow = (org: string, from: string, extra = "") =>
  q(`insert into outbound_calls (organization_id, kind, to_e164, from_e164${extra ? ", purpose" : ""})
     values ($1, '${extra ? "ai" : "staff"}', '${PERSON}', $2${extra ? `, '${extra}'` : ""}) returning id`, [org, from]);
type Facts = {
  from_e164: string | null; business_name: string; timezone: string | null; blocked: boolean; known_caller: boolean;
  ai_consent: boolean; staff_today: number; ai_today: number; ai_to_number_today: number; ai_active_to_number: boolean;
  usage_limited: boolean; disabled: string[];
};
const facts = (org: string, to = PERSON) => q<Facts>("select * from public.outbound_facts($1, $2)", [org, to]).then((r) => r[0]);

beforeAll(async () => {
  db = await makeDb();
  await db.exec(`
    insert into organizations (id, name, slug) values ('${ORG_A}', 'A Org', 'a'), ('${ORG_B}', 'B Org', 'b');
    insert into memberships values ('${ORG_A}', '${A_OWNER}', 'owner'), ('${ORG_A}', '${A_STAFF}', 'staff'), ('${ORG_B}', '${B_OWNER}', 'owner');
    insert into phone_numbers (organization_id, e164) values ('${ORG_A}', '${A_NUM}'), ('${ORG_B}', '${B_NUM}');
    insert into receptionist_configs (organization_id, display_name, timezone) values ('${ORG_A}', 'Masjid A', 'America/Indiana/Indianapolis');
  `);
});

describe("outbound_calls caller ID", () => {
  it("accepts the organization's own number and refuses another organization's", async () => {
    await asServer(db, async () => {
      expect((await insertRow(ORG_A, A_NUM)).length).toBe(1);
      expect(await fails(() => insertRow(ORG_A, B_NUM))).toBe(true);
      expect(await fails(() => insertRow(ORG_A, "+13175559999"))).toBe(true);
    });
  });

  it("cannot be switched to another organization's number afterwards", async () => {
    await asServer(db, async () => {
      const [row] = await insertRow(ORG_A, A_NUM);
      expect(await fails(() => q("update outbound_calls set from_e164 = $1 where id = $2", [B_NUM, (row as { id: string }).id]))).toBe(true);
      expect(await fails(() => q("update outbound_calls set organization_id = $1 where id = $2", [ORG_B, (row as { id: string }).id]))).toBe(true);
    });
  });

  it("an AI call needs a purpose and a short note", async () => {
    await asServer(db, async () => {
      expect(await fails(() => q(`insert into outbound_calls (organization_id, kind, to_e164, from_e164) values ($1, 'ai', $2, $3)`, [ORG_A, PERSON, A_NUM]))).toBe(true);
      expect(await fails(() => q(`insert into outbound_calls (organization_id, kind, to_e164, from_e164, purpose, note) values ($1, 'ai', $2, $3, 'custom', $4)`, [ORG_A, PERSON, A_NUM, "x".repeat(301)]))).toBe(true);
      expect((await insertRow(ORG_A, A_NUM, "custom")).length).toBe(1);
    });
  });
});

describe("outbound_calls access", () => {
  it("members read only their own organization's attempts and cannot write any", async () => {
    await db.exec(`insert into outbound_calls (organization_id, kind, to_e164, from_e164, room) values
      ('${ORG_A}', 'staff', '${PERSON}', '${A_NUM}', 'out-a'), ('${ORG_B}', 'staff', '${PERSON}', '${B_NUM}', 'out-b')`);
    expect(await asRole(db, A_STAFF, () => q("select room from outbound_calls"))).toEqual([{ room: "out-a" }]);
    expect(await asRole(db, B_OWNER, () => q("select room from outbound_calls"))).toEqual([{ room: "out-b" }]);
    expect(await asRole(db, null, () => fails(() => q("select room from outbound_calls")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => insertRow(ORG_A, A_NUM)))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("update outbound_calls set status = 'connected'")))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("select * from public.outbound_facts($1, $2)", [ORG_A, PERSON])))).toBe(true);
  });

  it("calls have a direction that defaults to inbound", async () => {
    await asServer(db, async () => {
      const [c] = await q<{ direction: string }>("insert into calls (organization_id) values ($1) returning direction", [ORG_A]);
      expect(c?.direction).toBe("inbound");
      expect(await fails(() => q("insert into calls (organization_id, direction) values ($1, 'sideways')", [ORG_A]))).toBe(true);
    });
  });
});

describe("OK for AI to call", () => {
  it("an owner marks a number, with who and when; staff and other organizations cannot", async () => {
    await asRole(db, A_OWNER, async () => {
      await q("select public.set_ai_call_consent($1, $2, true)", [ORG_A, PERSON]);
      const [row] = await q<{ ai_call_ok: boolean; ai_call_ok_by: string; call_count: number; ai_call_ok_at: string | null }>(
        "select ai_call_ok, ai_call_ok_by, call_count, ai_call_ok_at from callers where e164 = $1", [PERSON]);
      expect(row?.ai_call_ok).toBe(true);
      expect(row?.ai_call_ok_by).toBe(A_OWNER);
      expect(row?.call_count).toBe(0);
      expect(row?.ai_call_ok_at).not.toBeNull();
    });
    expect(await asRole(db, A_STAFF, () => fails(() => q("select public.set_ai_call_consent($1, $2, true)", [ORG_A, PERSON])))).toBe(true);
    expect(await asRole(db, B_OWNER, () => fails(() => q("select public.set_ai_call_consent($1, $2, true)", [ORG_A, PERSON])))).toBe(true);
    expect(await asRole(db, null, () => fails(() => q("select public.set_ai_call_consent($1, $2, true)", [ORG_A, PERSON])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("select public.set_ai_call_consent($1, 'not a number', true)", [ORG_A])))).toBe(true);
    // The mark cannot be set by a plain update either.
    expect(await asRole(db, A_OWNER, () => fails(() => q("update callers set ai_call_ok = true")))).toBe(true);
  });
});

describe("outbound facts", () => {
  it("picks this organization's own number and reads only its own lists", async () => {
    await db.exec(`
      delete from outbound_calls; delete from callers; delete from blocked_numbers;
      insert into blocked_numbers (organization_id, e164) values ('${ORG_B}', '${PERSON}');
      insert into callers (organization_id, e164, call_count, ai_call_ok) values ('${ORG_B}', '${PERSON}', 3, true);
    `);
    await asServer(db, async () => {
      const a = await facts(ORG_A);
      expect(a?.from_e164).toBe(A_NUM);
      expect(a?.business_name).toBe("Masjid A");
      expect(a?.timezone).toBe("America/Indiana/Indianapolis");
      expect(a?.blocked).toBe(false);
      expect(a?.known_caller).toBe(false);
      expect(a?.ai_consent).toBe(false);
      expect(a?.usage_limited).toBe(false);
      expect(a?.disabled).toEqual([]);
      const b = await facts(ORG_B);
      expect(b?.from_e164).toBe(B_NUM);
      expect(b?.timezone).toBeNull();
      expect(b?.blocked).toBe(true);
      expect(b?.known_caller).toBe(true);
      expect(b?.ai_consent).toBe(true);
    });
  });

  it("counts the last day's attempts, leaving out ones that were never dialed", async () => {
    await db.exec(`
      delete from outbound_calls;
      insert into outbound_calls (organization_id, kind, to_e164, from_e164, purpose, status, created_at) values
        ('${ORG_A}', 'ai', '${PERSON}', '${A_NUM}', 'custom', 'no_answer', now() - interval '1 hour'),
        ('${ORG_A}', 'ai', '${PERSON}', '${A_NUM}', 'custom', 'not_attempted', now() - interval '1 hour'),
        ('${ORG_A}', 'ai', '+13175550122', '${A_NUM}', 'custom', 'queued', now() - interval '5 minutes'),
        ('${ORG_A}', 'ai', '${PERSON}', '${A_NUM}', 'custom', 'busy', now() - interval '2 days'),
        ('${ORG_A}', 'staff', '${PERSON}', '${A_NUM}', null, 'connected', now()),
        ('${ORG_B}', 'ai', '${PERSON}', '${B_NUM}', 'custom', 'queued', now());
    `);
    await asServer(db, async () => {
      const a = await facts(ORG_A);
      expect(a?.ai_today).toBe(2);
      expect(a?.staff_today).toBe(1);
      expect(a?.ai_to_number_today).toBe(1);
      expect(a?.ai_active_to_number).toBe(false);
      expect((await facts(ORG_A, "+13175550122"))?.ai_active_to_number).toBe(true);
    });
  });

  it("knows when the organization is at its limit and which switches are off", async () => {
    await db.exec(`
      insert into usage_allowances (plan, included_minutes) values ('standard', 1)
        on conflict (plan) do update set included_minutes = 1;
      insert into billing_accounts (organization_id, plan, status) values ('${ORG_A}', 'standard', 'active')
        on conflict (organization_id) do update set plan = 'standard', status = 'active';
      insert into calls (organization_id, started_at, duration_seconds) values ('${ORG_A}', now(), 600);
      insert into organization_features (organization_id, disabled) values ('${ORG_A}', array['outbound_ai']);
    `);
    await asServer(db, async () => {
      const a = await facts(ORG_A);
      expect(a?.usage_limited).toBe(true);
      expect(a?.disabled).toEqual(["outbound_ai"]);
    });
    expect(await asServer(db, () => fails(() => q(`select 1`)))).toBe(false);
    await db.exec("begin");
    expect(await fails(() => q(`update organization_features set disabled = array['nonsense'] where organization_id = $1`, [ORG_A]))).toBe(true);
    await db.exec("rollback");
  });
});

describe("do not call", () => {
  it("adds the number of that call to that organization's blocked list only", async () => {
    await db.exec(`delete from blocked_numbers; delete from outbound_calls;`);
    const [row] = await q<{ id: string }>(
      `insert into outbound_calls (organization_id, kind, to_e164, from_e164, purpose, status) values ($1, 'ai', $2, $3, 'custom', 'connected') returning id`,
      [ORG_A, PERSON, A_NUM],
    );
    await asServer(db, async () => {
      // Named with the wrong organization: nothing happens.
      expect((await q<{ ok: boolean }>("select public.outbound_opt_out($1, $2) as ok", [ORG_B, row!.id]))[0]?.ok).toBe(false);
      expect(await q("select * from blocked_numbers")).toEqual([]);
      expect((await q<{ ok: boolean }>("select public.outbound_opt_out($1, $2) as ok", [ORG_A, row!.id]))[0]?.ok).toBe(true);
      // Twice is fine.
      expect((await q<{ ok: boolean }>("select public.outbound_opt_out($1, $2) as ok", [ORG_A, row!.id]))[0]?.ok).toBe(true);
      expect(await q("select organization_id, e164 from blocked_numbers")).toEqual([{ organization_id: ORG_A, e164: PERSON }]);
      expect(await q("select status from outbound_calls where id = $1", [row!.id])).toEqual([{ status: "opted_out" }]);
    });
    expect(await asRole(db, A_OWNER, () => fails(() => q("select public.outbound_opt_out($1, $2)", [ORG_A, row!.id])))).toBe(true);
    expect(await asRole(db, A_OWNER, () => fails(() => q("insert into blocked_numbers (organization_id, e164) values ($1, '+13175550199')", [ORG_B])))).toBe(true);
  });
});
