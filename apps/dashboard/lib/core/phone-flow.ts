import { normalizeNumber } from "./outbound";
import { startStaffCall, type FlowResult, type OutboundDeps, type Who } from "./outbound-flow";
import {
  emergencyEmail,
  emergencyTime,
  emergencyNumber,
  emergencyNumberFor,
  emergencyRecipients,
  extensionNumber,
  locationText,
  outsideCallReadiness,
  outsideCallerId,
  ringLive,
  type Line,
  type Location,
  type NumberRow,
} from "./phone-system";

// The team phone: one entry point for everything typed into the dialer. 911 and 933 always go
// through (Kari's Law); an extension rings a colleague; anything else is an outside call, which needs
// the line's 911 address set and registered first. The database and LiveKit are passed in so tests
// can check exactly what would be dialed and who would be told.

export type PhoneContext = {
  business: string;
  line: Line | null;
  lines: Line[];
  noticeAccepted: boolean;
  locations: Location[];
  numbers: Array<NumberRow & { created_at?: string }>;
  company: string | null;
  adminEmails: string[];
  extraEmails: string[];
  ringSeconds: number;
  timeZone?: string | null; // the business's time zone, for the time in the 911 alert
};

export type PhoneDeps = OutboundDeps & {
  phoneContext(orgId: string, userId: string): Promise<PhoneContext>;
  insertEmergency(row: Record<string, unknown>): Promise<void>;
  updateEmergency(orgId: string, id: string, patch: Record<string, unknown>): Promise<void>;
  sendMail(to: string[], mail: { subject: string; text: string; html: string }): Promise<boolean>;
  // Keeps work going after the response is sent (Next's after()); in tests it just runs it.
  background(work: () => Promise<void>): void;
  insertRing(row: Record<string, unknown>): Promise<string>;
  claimRing(orgId: string, userId: string, ringId: string, now: Date): Promise<{ room: string; line_id: string } | null>;
  setRing(orgId: string, userId: string, ringId: string, status: "declined" | "cancelled"): Promise<void>;
  lineToken(room: string, identity: string, name: string): Promise<{ url: string; token: string }>;
};

export type PhoneWho = Who & { ipHash: string | null };

const refuse = (error: string, status = 409, extra: Record<string, unknown> = {}): FlowResult => ({ status, body: { error, ...extra } });
const field = (body: unknown, key: string): unknown =>
  body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>)[key] : undefined;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function placePhoneCall(deps: PhoneDeps, who: PhoneWho, body: unknown): Promise<FlowResult> {
  const raw = field(body, "to");
  const ctx = await deps.phoneContext(who.orgId, who.userId);
  const sos = emergencyNumber(raw);
  // 911 first, before any other check: no role, line, hours, limit or block can stop it.
  if (sos) return placeEmergency(deps, who, ctx, sos);

  const ext = extensionNumber(raw);
  if (ext && !normalizeNumber(raw)) return callExtension(deps, who, ctx, ext);

  const ready = outsideCallReadiness({
    line: ctx.line, noticeAccepted: ctx.noticeAccepted, ipHash: who.ipHash, now: deps.now(),
    company: ctx.company, numbers: ctx.numbers, locations: ctx.locations,
  });
  if (!ready.ready) return refuse("e911_not_ready", 409, { reason: ready.reason });
  const from = outsideCallerId(ctx.line!, ctx.company, field(body, "callerId"));
  if (!from) return refuse("no_number");
  return startStaffCall(deps, who, { to: raw }, { from, lineId: ctx.line!.id });
}

export async function placeEmergency(deps: PhoneDeps, who: PhoneWho, ctx: PhoneContext, dialed: "911" | "933"): Promise<FlowResult> {
  const id = deps.newId();
  const now = deps.now();
  const from = emergencyNumberFor(ctx.line, ctx.company);
  const num = ctx.numbers.find((n) => n.e164 === from);
  const locId = ctx.line?.location_id ?? num?.e911_location_id ?? null;
  const loc = ctx.locations.find((l) => l.id === locId) ?? null;
  const registered = Boolean(num && loc && num.e911_location_id === loc.id && num.e911_status === "registered");
  const room = `e911-${id}`;
  const callerName = ctx.line?.display_name ?? "A team member";

  // Tell the business at the same time as the call, never before it and never holding it up.
  const notify = async () => {
    const mail = emergencyEmail({
      business: ctx.business, caller: callerName, extension: ctx.line?.extension ?? null, dialed,
      callback: from, location: loc ? locationText(loc) : "", registered, when: emergencyTime(now, ctx.timeZone),
    });
    const to = emergencyRecipients(ctx.adminEmails, ctx.extraEmails);
    const sent = await deps.sendMail(to, mail).catch(() => false);
    await deps.updateEmergency(who.orgId, id, {
      notified_at: deps.now().toISOString(),
      notify_detail: sent ? `emailed ${to.length}` : "email not sent; dashboard alert only",
    }).catch(() => undefined);
  };

  const row = {
    id, organization_id: who.orgId, line_id: ctx.line?.id ?? null, user_id: who.userId, dialed, from_e164: from,
    caller_name: callerName.slice(0, 60), location_text: loc ? locationText(loc).slice(0, 300) : "",
    location_registered: registered, room, status: "dialing",
  };

  if (!deps.switch.on || !from) {
    await deps.insertEmergency({ ...row, status: "not_attempted", room: null }).catch(() => undefined);
    deps.background(notify);
    return { status: 200, body: { status: "emergency_unavailable", id } };
  }

  await deps.insertEmergency(row).catch(() => undefined);
  deps.background(notify);
  try {
    await deps.createRoom(room, { emptyTimeout: 60, departureTimeout: 30, maxParticipants: 3 });
    await deps.dial(deps.switch.trunkId, dialed, room, {
      fromNumber: from,
      participantIdentity: `psap-${id.slice(0, 12)}`,
      participantName: dialed === "933" ? "911 test" : "911",
      waitUntilAnswered: false,
      ringingTimeout: 80,
      maxCallDuration: 4 * 60 * 60,
    });
  } catch {
    await deps.updateEmergency(who.orgId, id, { status: "failed" }).catch(() => undefined);
    return { status: 502, body: { error: "emergency_failed", id } };
  }
  const pass = await deps.lineToken(room, `caller-${who.userId.slice(0, 8)}-${id.slice(0, 6)}`, callerName);
  return {
    status: 200,
    body: { status: "dialing", emergency: dialed, id, room, url: pass.url, token: pass.token, registered, location: row.location_text },
  };
}

async function callExtension(deps: PhoneDeps, who: PhoneWho, ctx: PhoneContext, ext: string): Promise<FlowResult> {
  const target = ctx.lines.find((l) => l.extension === ext && l.enabled);
  if (!target) return refuse("no_such_extension", 404);
  if (ctx.line && target.id === ctx.line.id) return refuse("own_extension", 400);
  if (!target.ring_browser && !(target.ring_cell && target.cell_e164)) return refuse("not_reachable", 409);
  const id = deps.newId();
  const room = `int-${id}`;
  try {
    await deps.createRoom(room, { emptyTimeout: 45, departureTimeout: 5, maxParticipants: 3 });
  } catch {
    return refuse("voice_unavailable", 502);
  }
  const from = ctx.line ? `${ctx.line.display_name} (ext. ${ctx.line.extension})` : "A colleague";
  const expires = new Date(deps.now().getTime() + ctx.ringSeconds * 1000).toISOString();
  if (target.ring_browser) {
    await deps.insertRing({
      organization_id: who.orgId, line_id: target.id, room, kind: "internal", from_label: from.slice(0, 80), expires_at: expires,
    });
  }
  if (target.ring_cell && target.cell_e164 && deps.switch.on && ctx.company) {
    const trunk = deps.switch.trunkId;
    deps.background(async () => {
      await deps
        .dial(trunk, target.cell_e164!, room, {
          fromNumber: ctx.company!, participantIdentity: `cell-${target.id.slice(0, 8)}`, participantName: target.display_name,
          waitUntilAnswered: false, ringingTimeout: ctx.ringSeconds, maxCallDuration: 60 * 60,
        })
        .catch(() => undefined);
    });
  }
  const pass = await deps.lineToken(room, `caller-${who.userId.slice(0, 8)}-${id.slice(0, 6)}`, ctx.line?.display_name ?? "Team");
  return { status: 200, body: { status: "ringing", internal: true, to: target.display_name, room, url: pass.url, token: pass.token } };
}

// Answer a ring: only the person whose line is ringing, and only while it rings.
export async function answerRing(deps: PhoneDeps, who: PhoneWho, body: unknown): Promise<FlowResult> {
  const ring = field(body, "ring");
  if (typeof ring !== "string" || !UUID.test(ring)) return refuse("not_found", 404);
  const claimed = await deps.claimRing(who.orgId, who.userId, ring, deps.now());
  if (!claimed) return refuse("gone", 410);
  const ctx = await deps.phoneContext(who.orgId, who.userId);
  const name = ctx.line?.display_name ?? "Team";
  // "line-" tells the receptionist a person picked up, so it steps out of the call.
  const pass = await deps.lineToken(claimed.room, `line-${claimed.line_id.slice(0, 8)}-${deps.newId().slice(0, 6)}`, name);
  return { status: 200, body: { status: "answered", room: claimed.room, url: pass.url, token: pass.token } };
}

export async function declineRing(deps: PhoneDeps, who: PhoneWho, body: unknown): Promise<FlowResult> {
  const ring = field(body, "ring");
  if (typeof ring !== "string" || !UUID.test(ring)) return refuse("not_found", 404);
  await deps.setRing(who.orgId, who.userId, ring, "declined");
  return { status: 200, body: { status: "declined" } };
}

export { ringLive };
