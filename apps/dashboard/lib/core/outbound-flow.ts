import {
  aiRoom,
  clampSeconds,
  cleanNote,
  decideOutbound,
  isPurpose,
  normalizeNumber,
  RING_SECONDS,
  STAFF_CALL_MAX_SECONDS,
  staffEndOutcome,
  staffRoom,
  type Outcome,
  type OutboundFacts,
  type Purpose,
  type Refusal,
} from "./outbound";

// The steps behind the three outbound routes, with the database and LiveKit passed in, so the
// tests can check exactly what would be dialed (and that nothing is when the switch is off).
// The routes in app/api/outbound wire these to Supabase (server role) and livekit-server-sdk.

export type Who = { orgId: string; userId: string; role: string };

export type AttemptInsert = {
  id: string;
  line_id?: string;
  organization_id: string;
  kind: "staff" | "ai";
  placed_by: string;
  to_e164: string;
  from_e164: string;
  room: string | null;
  purpose: Purpose | null;
  note: string;
  message_id: string | null;
  status: Outcome;
  detail: string | null;
};

export type AttemptRow = {
  id: string;
  organization_id: string;
  kind: "staff" | "ai";
  room: string | null;
  call_id: string | null;
  created_at: string;
  ended_at: string | null;
};

export type DialOptions = {
  fromNumber: string;
  participantIdentity: string;
  participantName: string;
  waitUntilAnswered: boolean;
  ringingTimeout: number;
  maxCallDuration: number;
};

export type OutboundDeps = {
  switch: { on: true; trunkId: string } | { on: false };
  now(): Date;
  newId(): string;
  facts(orgId: string, to: string): Promise<OutboundFacts | null>;
  messagePhone(orgId: string, messageId: string): Promise<string | null>;
  insertAttempt(row: AttemptInsert): Promise<void>;
  updateAttempt(orgId: string, id: string, patch: Partial<Record<string, unknown>>): Promise<void>;
  findAttemptByRoom(room: string): Promise<AttemptRow | null>;
  insertCall(row: Record<string, unknown>): Promise<string | null>;
  updateCall(orgId: string, id: string, patch: Record<string, unknown>): Promise<void>;
  createRoom(name: string, opts: { emptyTimeout: number; departureTimeout: number; maxParticipants: number }): Promise<void>;
  deleteRoom(name: string): Promise<void>;
  dial(trunkId: string, to: string, room: string, opts: DialOptions): Promise<void>;
  dispatchAgent(room: string, metadata: string): Promise<void>;
  browserToken(room: string, identity: string): Promise<{ url: string; token: string }>;
};

export type FlowResult = { status: number; body: Record<string, unknown> };

const refuse = (reason: Refusal | string, status = 409): FlowResult => ({ status, body: { error: reason } });
const ROLES = new Set(["owner", "admin", "staff", "member"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAFF_ROOM = /^out-staff-[0-9a-f-]{36}$/;

const field = (body: unknown, key: string): unknown =>
  body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>)[key] : undefined;

// Team call from the dashboard. Only "to" is read from the request. The caller ID comes from the
// organization's own number in the facts, never from the request.
// The phone system (phone-flow.ts) passes the caller ID the person chose (their direct number or the
// business number, both already checked to be this organization's) and their line.
export async function startStaffCall(
  deps: OutboundDeps,
  who: Who,
  body: unknown,
  line?: { from: string; lineId: string },
): Promise<FlowResult> {
  if (!ROLES.has(who.role)) return refuse("not_allowed", 403);
  const to = normalizeNumber(field(body, "to"));
  if (!to) return refuse("invalid_number", 400);
  const facts = await deps.facts(who.orgId, to);
  if (!facts) return refuse("no_number");
  const checked = decideOutbound("staff", to, facts, deps.now());
  if (!checked.ok) return refuse(checked.reason);
  if (line && line.from === to) return refuse("own_number");
  const decision = { ok: true as const, from: line?.from ?? checked.from };

  const id = deps.newId();
  const base: AttemptInsert = {
    ...(line ? { line_id: line.lineId } : {}),
    id, organization_id: who.orgId, kind: "staff", placed_by: who.userId, to_e164: to, from_e164: decision.from,
    room: null, purpose: null, note: "", message_id: null, status: "not_attempted", detail: "outbound_off",
  };
  if (!deps.switch.on) {
    await deps.insertAttempt(base);
    return { status: 200, body: { status: "not_attempted", reason: "outbound_off", id } };
  }

  const room = staffRoom(id);
  await deps.insertAttempt({ ...base, room, status: "dialing", detail: null });
  try {
    await deps.createRoom(room, { emptyTimeout: 30, departureTimeout: 5, maxParticipants: 3 });
  } catch {
    await deps.updateAttempt(who.orgId, id, { status: "failed", detail: "room not created", ended_at: deps.now().toISOString() });
    return refuse("voice_unavailable", 502);
  }
  const callId = await deps.insertCall({
    ...(line ? { line_id: line.lineId } : {}),
    organization_id: who.orgId, direction: "outbound", placed_by: who.userId, room_name: room,
    caller_e164: to, dialed_e164: decision.from, started_at: deps.now().toISOString(),
  });
  if (callId) await deps.updateAttempt(who.orgId, id, { call_id: callId });
  try {
    await deps.dial(deps.switch.trunkId, to, room, {
      fromNumber: decision.from,
      participantIdentity: `callee-${id.slice(0, 12)}`,
      participantName: "Callee",
      // The browser follows the ringing through the participant's sip.callStatus attribute.
      waitUntilAnswered: false,
      ringingTimeout: RING_SECONDS,
      maxCallDuration: STAFF_CALL_MAX_SECONDS,
    });
  } catch {
    const ended = deps.now().toISOString();
    await deps.updateAttempt(who.orgId, id, { status: "failed", detail: "dial refused", ended_at: ended, duration_seconds: 0 });
    if (callId) await deps.updateCall(who.orgId, callId, { ended_at: ended, duration_seconds: 0, outcome: "failed", ended_reason: "dial_failed" });
    await deps.deleteRoom(room).catch(() => undefined);
    return refuse("dial_failed", 502);
  }
  const pass = await deps.browserToken(room, `staff-${who.userId.slice(0, 8)}-${id.slice(0, 6)}`);
  return { status: 200, body: { status: "dialing", id, room, url: pass.url, token: pass.token } };
}

// "Have Hajib call": the receptionist calls one number for one purpose. The number is either typed
// or taken from a message's callback number (read from this organization's messages only).
export async function startAiCall(deps: OutboundDeps, who: Who, body: unknown): Promise<FlowResult> {
  if (!ROLES.has(who.role)) return refuse("not_allowed", 403);
  const purpose = field(body, "purpose");
  if (!isPurpose(purpose)) return refuse("invalid_purpose", 400);
  const note = cleanNote(field(body, "note"));
  if (purpose === "custom" && !note) return refuse("note_required", 400);

  const messageId = field(body, "messageId");
  let raw: unknown = field(body, "to");
  let message: string | null = null;
  if (typeof messageId === "string" && messageId) {
    if (!UUID.test(messageId)) return refuse("invalid_number", 400);
    raw = await deps.messagePhone(who.orgId, messageId);
    message = messageId;
  }
  const to = normalizeNumber(raw);
  if (!to) return refuse("invalid_number", 400);
  const facts = await deps.facts(who.orgId, to);
  if (!facts) return refuse("no_number");
  const decision = decideOutbound("ai", to, facts, deps.now());
  if (!decision.ok) return refuse(decision.reason);

  const id = deps.newId();
  const base: AttemptInsert = {
    id, organization_id: who.orgId, kind: "ai", placed_by: who.userId, to_e164: to, from_e164: decision.from,
    room: null, purpose, note, message_id: message, status: "not_attempted", detail: "outbound_off",
  };
  if (!deps.switch.on) {
    await deps.insertAttempt(base);
    return { status: 200, body: { status: "not_attempted", reason: "outbound_off", id } };
  }
  const room = aiRoom(id);
  await deps.insertAttempt({ ...base, room, status: "queued", detail: null });
  try {
    await deps.createRoom(room, { emptyTimeout: 120, departureTimeout: 5, maxParticipants: 2 });
    // The agent reads the row by id and checks it belongs to this organization before dialing.
    await deps.dispatchAgent(room, JSON.stringify({ mode: "outbound", org_id: who.orgId, outbound_id: id }));
  } catch {
    await deps.updateAttempt(who.orgId, id, { status: "failed", detail: "voice service unavailable", ended_at: deps.now().toISOString() });
    await deps.deleteRoom(room).catch(() => undefined);
    return refuse("voice_unavailable", 502);
  }
  return { status: 200, body: { status: "queued", id } };
}

// End a team call. Only a room of a team call of the signed-in person's own organization can be
// ended; anything else is answered "not found" and nothing is touched.
export async function hangupStaffCall(deps: OutboundDeps, who: Who, body: unknown): Promise<FlowResult> {
  if (!ROLES.has(who.role)) return refuse("not_allowed", 403);
  const room = field(body, "room");
  if (typeof room !== "string" || !STAFF_ROOM.test(room)) return refuse("not_found", 404);
  const row = await deps.findAttemptByRoom(room);
  if (!row || row.organization_id !== who.orgId || row.kind !== "staff") return refuse("not_found", 404);

  await deps.deleteRoom(room).catch(() => undefined);
  if (row.ended_at) return { status: 200, body: { status: "ended" } };

  const now = deps.now();
  const outcome = staffEndOutcome(field(body, "outcome"));
  const seconds = outcome === "connected" ? clampSeconds(field(body, "seconds"), row.created_at, now) : 0;
  const ended = now.toISOString();
  await deps.updateAttempt(who.orgId, row.id, {
    status: outcome,
    ended_at: ended,
    duration_seconds: seconds,
    ...(outcome === "connected" ? { answered_at: new Date(now.getTime() - seconds * 1000).toISOString() } : {}),
  });
  if (row.call_id) {
    await deps.updateCall(who.orgId, row.call_id, {
      ended_at: ended,
      duration_seconds: seconds,
      outcome: outcome === "connected" ? "completed" : outcome,
      ended_reason: outcome === "connected" ? "staff_call_ended" : outcome,
    });
  }
  return { status: 200, body: { status: "ended", outcome, seconds } };
}
