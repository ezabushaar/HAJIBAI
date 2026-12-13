import { describe, expect, it } from "vitest";
import {
  AI_ATTEMPTS_PER_NUMBER_PER_DAY,
  AI_CALLS_PER_DAY,
  clampSeconds,
  cleanNote,
  decideOutbound,
  normalizeNumber,
  outboundSwitch,
  outcomeForSipStatus,
  phaseFromSipStatus,
  STAFF_CALLS_PER_DAY, TRIAL_STAFF_CALLS_PER_DAY, TRIAL_AI_CALLS_PER_DAY,
  staffEndOutcome,
  withinCallingHours,
  cleanWindow,
  type OutboundFacts,
} from "../apps/dashboard/lib/core/outbound.js";
import {
  hangupStaffCall,
  startAiCall,
  startStaffCall,
  type AttemptInsert,
  type AttemptRow,
  type DialOptions,
  type OutboundDeps,
} from "../apps/dashboard/lib/core/outbound-flow.js";

const ORG_A = "aaaaaaaa-0000-0000-0000-000000000001";
const ORG_B = "bbbbbbbb-0000-0000-0000-000000000002";
const USER = "a1111111-0000-0000-0000-000000000001";
const A_NUM = "+13175550100";
const B_NUM = "+13175550200";
const PERSON = "+13175550111";
// Wednesday 9 December 2026, 15:00 UTC is 10:00 in Indianapolis.
const OPEN = new Date("2026-12-09T15:00:00Z");
const NIGHT = new Date("2026-12-10T03:00:00Z"); // 22:00 the evening before, in Indianapolis

const facts = (over: Partial<OutboundFacts> = {}): OutboundFacts => ({
  from_e164: A_NUM,
  business_name: "Masjid A",
  timezone: "America/Indiana/Indianapolis",
  blocked: false,
  known_caller: true,
  ai_consent: false,
  staff_today: 0,
  ai_today: 0,
  ai_to_number_today: 0,
  ai_active_to_number: false,
  usage_limited: false,
    billing_active: true,
  disabled: [],
  ...over,
});

describe("number to call", () => {
  it("normalizes to E.164 and refuses anything else", () => {
    expect(normalizeNumber("(317) 555-0111")).toBe(PERSON);
    expect(normalizeNumber("1 317 555 0111")).toBe(PERSON);
    expect(normalizeNumber("+966 50 123 4567")).toBe("+966501234567");
    for (const bad of ["", "12345", "+0123456789", "sip:+13175550111@x", "abc", null, 42, "+1".padEnd(50, "1")]) {
      expect(normalizeNumber(bad), String(bad)).toBeNull();
    }
  });

  it("keeps a custom note short, on one line, without control characters", () => {
    expect(cleanNote("  Ask about\n\nFriday\u0000 ")).toBe("Ask about Friday");
    expect(cleanNote("x".repeat(400))).toHaveLength(300);
    expect(cleanNote(undefined)).toBe("");
  });
});

describe("calling hours", () => {
  it("are 09:00 to 20:00 in the organization's time zone", () => {
    expect(withinCallingHours(OPEN, "America/Indiana/Indianapolis")).toBe(true);
    expect(withinCallingHours(NIGHT, "America/Indiana/Indianapolis")).toBe(false);
    expect(withinCallingHours(new Date("2026-12-09T13:59:00Z"), "America/Indiana/Indianapolis")).toBe(false); // 08:59
    expect(withinCallingHours(new Date("2026-12-09T14:00:00Z"), "America/Indiana/Indianapolis")).toBe(true); // 09:00
    expect(withinCallingHours(new Date("2026-12-10T01:00:00Z"), "America/Indiana/Indianapolis")).toBe(false); // 20:00
    // 22:00 UTC is 01:00 in Riyadh.
    expect(withinCallingHours(new Date("2026-12-09T22:00:00Z"), "Asia/Riyadh")).toBe(false);
    expect(withinCallingHours(OPEN, null)).toBeNull();
    expect(withinCallingHours(OPEN, "Not/AZone")).toBeNull();
  });
});

describe("decideOutbound", () => {
  it("calls from the organization's own number", () => {
    expect(decideOutbound("staff", PERSON, facts(), OPEN)).toEqual({ ok: true, from: A_NUM });
    expect(decideOutbound("ai", PERSON, facts(), OPEN)).toEqual({ ok: true, from: A_NUM });
  });

  it("refuses without a number, for a blocked number, at the usage limit and for an invalid number", () => {
    expect(decideOutbound("staff", PERSON, facts({ from_e164: null }), OPEN)).toEqual({ ok: false, reason: "no_number" });
    expect(decideOutbound("staff", PERSON, facts({ blocked: true }), OPEN)).toEqual({ ok: false, reason: "blocked" });
    expect(decideOutbound("ai", PERSON, facts({ blocked: true }), OPEN)).toEqual({ ok: false, reason: "blocked" });
    expect(decideOutbound("staff", PERSON, facts({ usage_limited: true }), OPEN)).toEqual({ ok: false, reason: "usage_limit" });
    expect(decideOutbound("ai", PERSON, facts({ usage_limited: true }), OPEN)).toEqual({ ok: false, reason: "usage_limit" });
    expect(decideOutbound("staff", "3175550111", facts(), OPEN)).toEqual({ ok: false, reason: "invalid_number" });
    expect(decideOutbound("staff", A_NUM, facts(), OPEN)).toEqual({ ok: false, reason: "own_number" });
  });

  it("team calls follow the owner's hours: any time by default, or the window they set", () => {
    expect(decideOutbound("staff", PERSON, facts(), NIGHT)).toEqual({ ok: true, from: A_NUM });
    expect(decideOutbound("staff", PERSON, facts({ team_window: { from: 9, until: 20 } }), NIGHT)).toEqual({ ok: false, reason: "outside_hours" });
    expect(decideOutbound("staff", PERSON, facts({ team_window: { from: 9, until: 20 } }), OPEN).ok).toBe(true);
  });

  it("AI calls follow the owner's hours but never outside 8 to 21", () => {
    expect(cleanWindow({ from: 0, until: 24 }, "ai")).toEqual({ from: 8, until: 21 });
    expect(cleanWindow({ from: 10, until: 12 }, "ai")).toEqual({ from: 10, until: 12 });
    expect(cleanWindow({ from: 15, until: 3 }, "staff")).toEqual({ from: 15, until: 16 });
    expect(cleanWindow(null, "staff")).toEqual({ from: 0, until: 24 });
    expect(decideOutbound("ai", PERSON, facts({ ai_window: { from: 0, until: 24 } }), NIGHT)).toEqual({ ok: false, reason: "outside_hours" });
  });

  it("keeps to calling hours; AI calls need a known time zone, team calls do not", () => {
    expect(decideOutbound("staff", PERSON, facts({ team_window: { from: 9, until: 20 } }), NIGHT)).toEqual({ ok: false, reason: "outside_hours" });
    expect(decideOutbound("ai", PERSON, facts(), NIGHT)).toEqual({ ok: false, reason: "outside_hours" });
    expect(decideOutbound("ai", PERSON, facts({ timezone: null }), OPEN)).toEqual({ ok: false, reason: "no_timezone" });
    expect(decideOutbound("staff", PERSON, facts({ timezone: null }), OPEN)).toEqual({ ok: true, from: A_NUM });
  });

  it("applies the daily limits", () => {
    expect(decideOutbound("staff", PERSON, facts({ staff_today: STAFF_CALLS_PER_DAY - 1 }), OPEN).ok).toBe(true);
    expect(decideOutbound("staff", PERSON, facts({ staff_today: STAFF_CALLS_PER_DAY }), OPEN)).toEqual({ ok: false, reason: "daily_limit" });
    expect(decideOutbound("ai", PERSON, facts({ ai_today: AI_CALLS_PER_DAY, ai_consent: true }), OPEN)).toEqual({ ok: false, reason: "daily_limit" });
    // A free trial gets lower caps.
    expect(decideOutbound("staff", PERSON, facts({ staff_today: TRIAL_STAFF_CALLS_PER_DAY, on_trial: true }), OPEN)).toEqual({ ok: false, reason: "daily_limit" });
    expect(decideOutbound("ai", PERSON, facts({ ai_today: TRIAL_AI_CALLS_PER_DAY, on_trial: true, ai_consent: true }), OPEN)).toEqual({ ok: false, reason: "daily_limit" });
    expect(decideOutbound("ai", PERSON, facts({ ai_active_to_number: true }), OPEN)).toEqual({ ok: false, reason: "already_calling" });
    expect(decideOutbound("ai", PERSON, facts({ ai_to_number_today: AI_ATTEMPTS_PER_NUMBER_PER_DAY }), OPEN)).toEqual({ ok: false, reason: "number_limit" });
    // The AI limits do not apply to team calls.
    expect(decideOutbound("staff", PERSON, facts({ ai_today: 99, ai_to_number_today: 9, ai_active_to_number: true }), OPEN).ok).toBe(true);
  });

  it("calls only US and Canada numbers, and only while the plan is active", () => {
    expect(decideOutbound("staff", "+442071838750", facts(), OPEN)).toEqual({ ok: false, reason: "country" });
    expect(decideOutbound("staff", PERSON, facts({ billing_active: false }), OPEN)).toEqual({ ok: false, reason: "billing_inactive" });
    expect(decideOutbound("staff", PERSON, facts({ billing_active: undefined }), OPEN)).toEqual({ ok: false, reason: "billing_inactive" });
    expect(AI_ATTEMPTS_PER_NUMBER_PER_DAY).toBe(2);
  });

  it("AI calls need a past caller or the owner's OK", () => {
    expect(decideOutbound("ai", PERSON, facts({ known_caller: false }), OPEN)).toEqual({ ok: false, reason: "no_consent" });
    expect(decideOutbound("ai", PERSON, facts({ known_caller: false, ai_consent: true }), OPEN).ok).toBe(true);
    expect(decideOutbound("staff", PERSON, facts({ known_caller: false }), OPEN).ok).toBe(true);
  });

  it("respects the admin feature switches", () => {
    expect(decideOutbound("staff", PERSON, facts({ disabled: ["outbound"] }), OPEN)).toEqual({ ok: false, reason: "feature_off" });
    expect(decideOutbound("ai", PERSON, facts({ disabled: ["outbound"] }), OPEN)).toEqual({ ok: false, reason: "feature_off" });
    expect(decideOutbound("ai", PERSON, facts({ disabled: ["outbound_ai"] }), OPEN)).toEqual({ ok: false, reason: "feature_off" });
    expect(decideOutbound("staff", PERSON, facts({ disabled: ["outbound_ai"] }), OPEN).ok).toBe(true);
  });
});

describe("switch, statuses and outcomes", () => {
  it("dials only with ALLOW_REAL_OUTBOUND and a trunk", () => {
    expect(outboundSwitch({ allowRealOutbound: true, outboundTrunkId: "ST_x" })).toEqual({ on: true, trunkId: "ST_x" });
    expect(outboundSwitch({ allowRealOutbound: false, outboundTrunkId: "ST_x" })).toEqual({ on: false });
    expect(outboundSwitch({ allowRealOutbound: true, outboundTrunkId: null })).toEqual({ on: false });
    expect(outboundSwitch({ allowRealOutbound: true, outboundTrunkId: "  " })).toEqual({ on: false });
  });

  it("maps SIP codes and participant statuses", () => {
    expect(outcomeForSipStatus(486)).toBe("busy");
    expect(outcomeForSipStatus(603)).toBe("rejected");
    expect(outcomeForSipStatus(480)).toBe("no_answer");
    expect(outcomeForSipStatus(408)).toBe("no_answer");
    expect(outcomeForSipStatus(503)).toBe("failed");
    expect(outcomeForSipStatus(null)).toBe("failed");
    expect(phaseFromSipStatus("dialing")).toBe("dialing");
    expect(phaseFromSipStatus("ringing")).toBe("ringing");
    expect(phaseFromSipStatus("active")).toBe("connected");
    expect(phaseFromSipStatus("hangup")).toBe("ended");
    expect(phaseFromSipStatus(undefined)).toBeNull();
  });

  it("only trusts what is possible from the browser's report", () => {
    expect(staffEndOutcome("connected")).toBe("connected");
    expect(staffEndOutcome("opted_out")).toBe("failed");
    expect(staffEndOutcome(undefined)).toBe("failed");
    const created = "2026-12-09T15:00:00Z";
    const now = new Date("2026-12-09T15:02:00Z");
    expect(clampSeconds(60, created, now)).toBe(60);
    expect(clampSeconds(9999, created, now)).toBe(120);
    expect(clampSeconds(-5, created, now)).toBe(0);
    expect(clampSeconds("60", created, now)).toBe(0);
  });
});

// A fake database and LiveKit. Every call to LiveKit is recorded; nothing leaves the process.
function fakeDeps(opts: { on?: boolean; facts?: Record<string, OutboundFacts>; dialFails?: boolean } = {}) {
  const rows: Array<AttemptInsert & Record<string, unknown>> = [];
  const calls: Array<Record<string, unknown>> = [];
  const dialed: Array<{ trunk: string; to: string; room: string; opts: DialOptions }> = [];
  const dispatched: Array<{ room: string; metadata: string }> = [];
  const rooms: string[] = [];
  const deleted: string[] = [];
  const messages: Record<string, { org: string; phone: string }> = {
    "11111111-1111-4111-8111-111111111111": { org: ORG_A, phone: "(317) 555-0133" },
    "22222222-2222-4222-8222-222222222222": { org: ORG_B, phone: "(317) 555-0144" },
  };
  // Facts per organization, as outbound_facts returns them: each organization's own number.
  const perOrg = opts.facts ?? { [ORG_A]: facts(), [ORG_B]: facts({ from_e164: B_NUM }) };
  let n = 0;
  const deps: OutboundDeps = {
    switch: opts.on === false ? { on: false } : { on: true, trunkId: "ST_test" },
    now: () => OPEN,
    newId: () => `0000000${++n}-0000-4000-8000-000000000000`,
    facts: async (org) => perOrg[org] ?? null,
    messagePhone: async (org, id) => (messages[id]?.org === org ? messages[id]!.phone : null),
    insertAttempt: async (row) => void rows.push({ ...row, created_at: OPEN.toISOString(), call_id: null, ended_at: null }),
    updateAttempt: async (org, id, patch) => {
      const r = rows.find((x) => x.id === id && x.organization_id === org);
      if (r) Object.assign(r, patch);
    },
    findAttemptByRoom: async (room) => (rows.find((r) => r.room === room) as unknown as AttemptRow) ?? null,
    insertCall: async (row) => {
      calls.push({ ...row, id: `call-${calls.length + 1}` });
      return `call-${calls.length}`;
    },
    updateCall: async (org, id, patch) => {
      const c = calls.find((x) => x.id === id && x.organization_id === org);
      if (c) Object.assign(c, patch);
    },
    createRoom: async (name) => void rooms.push(name),
    deleteRoom: async (name) => void deleted.push(name),
    dial: async (trunk, to, room, o) => {
      dialed.push({ trunk, to, room, opts: o });
      if (opts.dialFails) throw new Error("486 Busy Here");
    },
    dispatchAgent: async (room, metadata) => void dispatched.push({ room, metadata }),
    browserToken: async (room) => ({ url: "wss://example.livekit.cloud", token: `token-for-${room}` }),
  };
  return { deps, rows, calls, dialed, dispatched, rooms, deleted };
}

const A = { orgId: ORG_A, userId: USER, role: "staff" };
const B = { orgId: ORG_B, userId: "b1111111-0000-0000-0000-000000000001", role: "owner" };

describe("team call", () => {
  it("dials from the organization's own number whatever the request says", async () => {
    const f = fakeDeps();
    const out = await startStaffCall(f.deps, A, { to: "(317) 555-0111", from: B_NUM, from_e164: B_NUM, fromNumber: "+15555550123", sip_number: B_NUM });
    expect(out.status).toBe(200);
    expect(f.dialed).toHaveLength(1);
    expect(f.dialed[0]).toMatchObject({ trunk: "ST_test", to: PERSON, opts: { fromNumber: A_NUM, waitUntilAnswered: false } });
    expect(f.rows[0]).toMatchObject({ organization_id: ORG_A, kind: "staff", from_e164: A_NUM, to_e164: PERSON, status: "dialing" });
    // Calls history gets an outbound row, and the browser pass is for this room only.
    expect(f.calls[0]).toMatchObject({ organization_id: ORG_A, direction: "outbound", caller_e164: PERSON, dialed_e164: A_NUM, placed_by: USER });
    expect(out.body.token).toBe(`token-for-${f.dialed[0]!.room}`);
    expect(f.dialed[0]!.room).toBe(out.body.room);
  });

  it("never uses another organization's number", async () => {
    const f = fakeDeps();
    await startStaffCall(f.deps, B, { to: PERSON, from: A_NUM });
    await startStaffCall(f.deps, A, { to: PERSON, from: B_NUM });
    expect(f.dialed.map((d) => d.opts.fromNumber)).toEqual([B_NUM, A_NUM]);
  });

  it("dials nothing when outbound is switched off, and records it as not attempted", async () => {
    const f = fakeDeps({ on: false });
    const out = await startStaffCall(f.deps, A, { to: PERSON });
    expect(out.body).toMatchObject({ status: "not_attempted", reason: "outbound_off" });
    expect(f.dialed).toEqual([]);
    expect(f.rooms).toEqual([]);
    expect(f.calls).toEqual([]);
    expect(f.rows).toMatchObject([{ status: "not_attempted", detail: "outbound_off", from_e164: A_NUM }]);
  });

  it("dials nothing for a refused call, and says why", async () => {
    for (const [over, reason] of [
      [{ blocked: true }, "blocked"],
      [{ usage_limited: true }, "usage_limit"],
      [{ from_e164: null }, "no_number"],
    ] as const) {
      const f = fakeDeps({ facts: { [ORG_A]: facts(over) } });
      const out = await startStaffCall(f.deps, A, { to: PERSON });
      expect(out).toEqual({ status: 409, body: { error: reason } });
      expect(f.dialed).toEqual([]);
      expect(f.rows).toEqual([]);
    }
    const f = fakeDeps();
    expect((await startStaffCall(f.deps, A, { to: "12" })).body).toEqual({ error: "invalid_number" });
    expect((await startStaffCall(f.deps, { ...A, role: "viewer" }, { to: PERSON })).status).toBe(403);
    expect(f.dialed).toEqual([]);
  });

  it("a failed dial is recorded and the room is closed", async () => {
    const f = fakeDeps({ dialFails: true });
    const out = await startStaffCall(f.deps, A, { to: PERSON });
    expect(out).toEqual({ status: 502, body: { error: "dial_failed" } });
    expect(f.rows[0]).toMatchObject({ status: "failed" });
    expect(f.calls[0]).toMatchObject({ outcome: "failed", duration_seconds: 0 });
    expect(f.deleted).toEqual([f.rooms[0]]);
  });
});

describe("hang up", () => {
  it("ends only a room of the signed-in person's own organization", async () => {
    const f = fakeDeps();
    const out = await startStaffCall(f.deps, A, { to: PERSON });
    const room = out.body.room as string;
    const refused = await hangupStaffCall(f.deps, B, { room, outcome: "connected", seconds: 10 });
    expect(refused).toEqual({ status: 404, body: { error: "not_found" } });
    expect(f.deleted).toEqual([]);
    expect(f.rows[0]?.status).toBe("dialing");
    // Rooms that are not team calls, or not rooms at all, are refused too.
    expect((await hangupStaffCall(f.deps, A, { room: "web-test-x" })).status).toBe(404);
    expect((await hangupStaffCall(f.deps, A, { room: "out-ai-00000001-0000-4000-8000-000000000000" })).status).toBe(404);
    expect(f.deleted).toEqual([]);
  });

  it("closes the room and records the outcome and talking time", async () => {
    const f = fakeDeps();
    const out = await startStaffCall(f.deps, A, { to: PERSON });
    const room = out.body.room as string;
    f.deps.now = () => new Date(OPEN.getTime() + 90_000);
    const done = await hangupStaffCall(f.deps, A, { room, outcome: "connected", seconds: 75 });
    expect(done.body).toEqual({ status: "ended", outcome: "connected", seconds: 75 });
    expect(f.deleted).toEqual([room]);
    expect(f.rows[0]).toMatchObject({ status: "connected", duration_seconds: 75 });
    expect(f.calls[0]).toMatchObject({ duration_seconds: 75, outcome: "completed" });
    // A second hang-up changes nothing.
    await hangupStaffCall(f.deps, A, { room, outcome: "no_answer" });
    expect(f.rows[0]).toMatchObject({ status: "connected", duration_seconds: 75 });
  });
});

describe("AI call", () => {
  it("queues the call and sends the receptionist with only the ids it needs", async () => {
    const f = fakeDeps();
    const out = await startAiCall(f.deps, A, { to: PERSON, purpose: "return_missed_call", from: B_NUM });
    expect(out.body).toMatchObject({ status: "queued" });
    expect(f.rows[0]).toMatchObject({ kind: "ai", from_e164: A_NUM, to_e164: PERSON, purpose: "return_missed_call", status: "queued" });
    expect(JSON.parse(f.dispatched[0]!.metadata)).toEqual({ mode: "outbound", org_id: ORG_A, outbound_id: f.rows[0]!.id });
    // The dashboard never dials an AI call itself; the voice agent does.
    expect(f.dialed).toEqual([]);
  });

  it("calls back a message's caller, only for a message of this organization", async () => {
    const f = fakeDeps();
    await startAiCall(f.deps, A, { messageId: "11111111-1111-4111-8111-111111111111", purpose: "follow_up_message", to: "+15555550199" });
    expect(f.rows[0]).toMatchObject({ to_e164: "+13175550133", message_id: "11111111-1111-4111-8111-111111111111" });
    const other = await startAiCall(f.deps, A, { messageId: "22222222-2222-4222-8222-222222222222", purpose: "follow_up_message" });
    expect(other.body).toEqual({ error: "invalid_number" });
    expect(f.rows).toHaveLength(1);
  });

  it("refuses without consent, outside hours, at the limits and with a bad purpose", async () => {
    const cases: Array<[Partial<OutboundFacts>, string]> = [
      [{ known_caller: false }, "no_consent"],
      [{ timezone: null }, "no_timezone"],
      [{ ai_to_number_today: 2 }, "number_limit"],
      [{ ai_active_to_number: true }, "already_calling"],
      [{ blocked: true }, "blocked"],
      [{ usage_limited: true }, "usage_limit"],
    ];
    for (const [over, reason] of cases) {
      const f = fakeDeps({ facts: { [ORG_A]: facts(over) } });
      expect((await startAiCall(f.deps, A, { to: PERSON, purpose: "custom", note: "Your order is ready" })).body).toEqual({ error: reason });
      expect(f.dispatched).toEqual([]);
    }
    const f = fakeDeps();
    f.deps.now = () => NIGHT;
    expect((await startAiCall(f.deps, A, { to: PERSON, purpose: "custom", note: "x" })).body).toEqual({ error: "outside_hours" });
    f.deps.now = () => OPEN;
    expect((await startAiCall(f.deps, A, { to: PERSON, purpose: "sell_things" })).body).toEqual({ error: "invalid_purpose" });
    expect((await startAiCall(f.deps, A, { to: PERSON, purpose: "custom", note: "   " })).body).toEqual({ error: "note_required" });
    expect(f.dispatched).toEqual([]);
  });

  it("sends nothing when outbound is switched off", async () => {
    const f = fakeDeps({ on: false });
    const out = await startAiCall(f.deps, A, { to: PERSON, purpose: "confirm_appointment" });
    expect(out.body).toMatchObject({ status: "not_attempted", reason: "outbound_off" });
    expect(f.dispatched).toEqual([]);
    expect(f.rooms).toEqual([]);
    expect(f.dialed).toEqual([]);
    expect(f.rows).toMatchObject([{ kind: "ai", status: "not_attempted", detail: "outbound_off" }]);
  });
});
