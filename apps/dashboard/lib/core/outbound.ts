import { toE164 } from "./phone";

// Outbound calling rules. Pure: the server reads the facts (migration 0025, outbound_facts) and
// passes them in. Two kinds of call:
//   staff  someone on the team dials from the dashboard and talks through the browser.
//   ai     "Have Hajib call": the receptionist calls a person back for one stated purpose.
// The caller ID is always the organization's own number from outbound_facts. Nothing a browser
// sends can change it; the request carries only the number to call.

export type OutboundKind = "staff" | "ai";

// Limits per organization. "Per day" means the last 24 hours. Attempts that were never dialed (for
// example while outbound is switched off) do not count.
// Daily caps keep a stolen or abused account from running up phone bills. A free trial gets less.
export const STAFF_CALLS_PER_DAY = 150;
export const AI_CALLS_PER_DAY = 60;
export const TRIAL_STAFF_CALLS_PER_DAY = 15;
export const TRIAL_AI_CALLS_PER_DAY = 10;
export const AI_ATTEMPTS_PER_NUMBER_PER_DAY = 2;
// Calling hours, in the organization's own time zone. The owner chooses them (Smart features).
// Team calls default to any time. AI calls default to 9 to 20 and may never go outside 8 to 21,
// the hours US law allows for automated calls.
export type CallWindow = { from: number; until: number };
export const CALL_HOURS: CallWindow = { from: 9, until: 20 };
export const ANY_TIME: CallWindow = { from: 0, until: 24 };
export const AI_HOURS_LIMIT: CallWindow = { from: 8, until: 21 };

// Keeps a window sensible: whole hours, from before until, AI windows inside the legal hours.
export function cleanWindow(w: Partial<CallWindow> | null | undefined, kind: OutboundKind): CallWindow {
  const fallback = kind === "ai" ? CALL_HOURS : ANY_TIME;
  const limit = kind === "ai" ? AI_HOURS_LIMIT : ANY_TIME;
  const from = Math.round(Number(w?.from));
  const until = Math.round(Number(w?.until));
  if (!Number.isFinite(from) || !Number.isFinite(until)) return fallback;
  const f = Math.max(limit.from, Math.min(from, limit.until - 1));
  const u = Math.min(limit.until, Math.max(until, f + 1));
  return { from: f, until: u };
}
export const NOTE_MAX = 300;
// How long the person's phone rings before we give up.
export const RING_SECONDS = 30;
// The longest a team call from the dashboard may last. LiveKit ends the call at this point.
export const STAFF_CALL_MAX_SECONDS = 60 * 60;

export const PURPOSES = ["return_missed_call", "follow_up_message", "confirm_appointment", "custom"] as const;
export type Purpose = (typeof PURPOSES)[number];
export const isPurpose = (v: unknown): v is Purpose => typeof v === "string" && (PURPOSES as readonly string[]).includes(v);

export const REFUSALS = [
  "invalid_number",
  "country",
  "billing_inactive",
  "no_number",
  "own_number",
  "blocked",
  "feature_off",
  "usage_limit",
  "outside_hours",
  "no_timezone",
  "daily_limit",
  "number_limit",
  "already_calling",
  "no_consent",
  "invalid_purpose",
  "note_required",
] as const;
export type Refusal = (typeof REFUSALS)[number];

// Outcomes recorded on outbound_calls.status, the same words the voice agent uses.
export const OUTCOMES = [
  "queued",
  "dialing",
  "connected",
  "busy",
  "no_answer",
  "rejected",
  "failed",
  "not_attempted",
  "voicemail",
  "opted_out",
] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const isOutcome = (v: unknown): v is Outcome => typeof v === "string" && (OUTCOMES as readonly string[]).includes(v);

// The number to call, as E.164 (+ and 7 to 15 digits). US numbers may be typed without +1.
export function normalizeNumber(input: unknown): string | null {
  // Digits, spaces and the usual separators only: no letters, so "sip:..." or "tel:..." is refused.
  if (typeof input !== "string" || input.length > 40 || !/^\s*\+?[\d\s().-]+$/.test(input)) return null;
  const e164 = toE164(input);
  return e164 && /^\+[1-9]\d{6,14}$/.test(e164) ? e164 : null;
}

// The custom note for an AI call: one line, trimmed, at most 300 characters. Control characters
// are removed so it cannot pretend to be a new section of the instructions.
export function cleanNote(input: unknown): string {
  if (typeof input !== "string") return "";
  return input.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
}

// The hour and minute it is now in a time zone, or null when the zone is unknown.
export function localTime(now: Date, timeZone: string | null | undefined): { hour: number; minute: number } | null {
  if (!timeZone) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === "hour")?.value);
    const minute = Number(parts.find((p) => p.type === "minute")?.value);
    return Number.isFinite(hour) && Number.isFinite(minute) ? { hour: hour % 24, minute } : null;
  } catch {
    return null;
  }
}

// true inside the window in local time, false outside, null when the time zone is unknown.
// A window of 0 to 24 is always open, even without a time zone.
export function withinCallingHours(now: Date, timeZone: string | null | undefined, window: CallWindow = CALL_HOURS): boolean | null {
  if (window.from <= 0 && window.until >= 24) return true;
  const t = localTime(now, timeZone);
  if (!t) return null;
  return t.hour >= window.from && t.hour < window.until;
}

// One row of outbound_facts(org, number).
export type OutboundFacts = {
  from_e164: string | null;
  business_name: string | null;
  timezone: string | null;
  blocked: boolean;
  known_caller: boolean;
  ai_consent: boolean;
  staff_today: number;
  ai_today: number;
  ai_to_number_today: number;
  ai_active_to_number: boolean;
  usage_limited: boolean;
  disabled: string[] | null;
  // The owner's calling hours. Missing means the defaults: team any time, AI 9 to 20.
  team_window?: CallWindow | null;
  ai_window?: CallWindow | null;
  // From billing_accounts (lib/core/billing.ts canTakeCalls). Missing is treated as not paying.
  billing_active?: boolean;
  on_trial?: boolean;
};

// US and Canada only (+1). Calls abroad cost many times more and are the usual fraud target.
export function inCallingArea(e164: string): boolean {
  return /^\+1[2-9]\d{9}$/.test(e164);
}

export type Decision = { ok: true; from: string } | { ok: false; reason: Refusal };

// May this call go ahead? Checked in a fixed order so the most useful reason is shown first.
export function decideOutbound(kind: OutboundKind, to: string, f: OutboundFacts, now: Date): Decision {
  const off = new Set(f.disabled ?? []);
  if (off.has("outbound") || (kind === "ai" && off.has("outbound_ai"))) return { ok: false, reason: "feature_off" };
  if (!normalizeNumber(to) || normalizeNumber(to) !== to) return { ok: false, reason: "invalid_number" };
  if (!inCallingArea(to)) return { ok: false, reason: "country" };
  if (f.billing_active !== true) return { ok: false, reason: "billing_inactive" };
  if (!f.from_e164) return { ok: false, reason: "no_number" };
  if (f.from_e164 === to) return { ok: false, reason: "own_number" };
  if (f.blocked) return { ok: false, reason: "blocked" };
  if (f.usage_limited) return { ok: false, reason: "usage_limit" };
  const window = kind === "ai" ? cleanWindow(f.ai_window ?? CALL_HOURS, "ai") : cleanWindow(f.team_window ?? ANY_TIME, "staff");
  const hours = withinCallingHours(now, f.timezone, window);
  if (hours === null && kind === "ai") return { ok: false, reason: "no_timezone" };
  if (hours === false) return { ok: false, reason: "outside_hours" };
  if (kind === "staff") {
    if (f.staff_today >= (f.on_trial ? TRIAL_STAFF_CALLS_PER_DAY : STAFF_CALLS_PER_DAY)) return { ok: false, reason: "daily_limit" };
    return { ok: true, from: f.from_e164 };
  }
  if (f.ai_today >= (f.on_trial ? TRIAL_AI_CALLS_PER_DAY : AI_CALLS_PER_DAY)) return { ok: false, reason: "daily_limit" };
  if (f.ai_active_to_number) return { ok: false, reason: "already_calling" };
  if (f.ai_to_number_today >= AI_ATTEMPTS_PER_NUMBER_PER_DAY) return { ok: false, reason: "number_limit" };
  if (!f.known_caller && !f.ai_consent) return { ok: false, reason: "no_consent" };
  return { ok: true, from: f.from_e164 };
}

// Real dialing needs both: ALLOW_REAL_OUTBOUND=true and an outbound trunk. Otherwise every attempt
// is recorded as not_attempted with the reason outbound_off and nothing dials.
export function outboundSwitch(env: { allowRealOutbound: boolean; outboundTrunkId: string | null }): { on: true; trunkId: string } | { on: false } {
  const trunk = (env.outboundTrunkId ?? "").trim();
  return env.allowRealOutbound && trunk ? { on: true, trunkId: trunk } : { on: false };
}

// The SIP participant's sip.callStatus attribute, as the browser sees it, in our words.
export type CallPhase = "dialing" | "ringing" | "connected" | "ended";
export function phaseFromSipStatus(status: string | undefined): CallPhase | null {
  switch (status) {
    case "dialing":
      return "dialing";
    case "ringing":
      return "ringing";
    case "active":
    case "automation":
      return "connected";
    case "hangup":
      return "ended";
    default:
      return null;
  }
}

// What a SIP final response means. Same table as the voice agent (services/agent dialer.py) and the
// LiveKit outbound calls page.
export function outcomeForSipStatus(code: number | null | undefined): Outcome {
  if (code === 486 || code === 600) return "busy";
  if (code === 403 || code === 603) return "rejected";
  if (code === 408 || code === 480 || code === 487) return "no_answer";
  return "failed";
}

// What the browser may report when a team call ends. Anything else is recorded as failed.
export const STAFF_END_OUTCOMES = ["connected", "no_answer", "busy", "rejected", "failed"] as const;
export type StaffEndOutcome = (typeof STAFF_END_OUTCOMES)[number];
export function staffEndOutcome(v: unknown): StaffEndOutcome {
  return typeof v === "string" && (STAFF_END_OUTCOMES as readonly string[]).includes(v) ? (v as StaffEndOutcome) : "failed";
}

// The talking time the browser reports, kept within what is possible: never negative and never
// longer than the time since the call was placed.
export function clampSeconds(reported: unknown, createdAt: string, now: Date): number {
  const n = typeof reported === "number" && Number.isFinite(reported) ? Math.floor(reported) : 0;
  const elapsed = Math.max(0, Math.floor((now.getTime() - Date.parse(createdAt)) / 1000));
  return Math.max(0, Math.min(n, elapsed, STAFF_CALL_MAX_SECONDS));
}

// Room names. Only this server makes them, so a room's name says which kind of call it is.
export const staffRoom = (id: string) => `out-staff-${id}`;
export const aiRoom = (id: string) => `out-ai-${id}`;
