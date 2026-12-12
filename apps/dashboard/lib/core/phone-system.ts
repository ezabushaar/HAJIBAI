// The team phone system's rules, with no database or network, so every rule is tested.
// See supabase/migrations/0033_phone_system.sql for the tables.
import { emailLayout, facts, panel, section } from "./email-layout";
import { formatPhone } from "./phone";

// The plain-language 911 notice. A new version (new date) asks everyone to accept it again.
export const E911_NOTICE_VERSION = "2026-12-09";

export type Location = {
  id: string;
  label: string;
  street: string;
  detail: string;
  city: string;
  state: string;
  postal: string;
  owned_by: string | null;
};

export type NumberRow = {
  e164: string;
  e911_location_id: string | null;
  e911_status: "none" | "removing" | "pending" | "registered" | "failed";
};

export type Line = {
  id: string;
  user_id: string;
  extension: string;
  display_name: string;
  direct_e164: string | null;
  cell_e164: string | null;
  ring_browser: boolean;
  ring_cell: boolean;
  take_calls: boolean;
  caller_id: "company" | "direct";
  enabled: boolean;
  location_id: string | null;
  location_confirmed_at: string | null;
  location_ip_hash: string | null;
};

// 911, and 933, the carrier's test number that reads back the address on file. Dialed exactly as
// typed with no prefix (Kari's Law). Spaces and dashes are ignored; nothing else is.
export function emergencyNumber(input: unknown): "911" | "933" | null {
  if (typeof input !== "string") return null;
  const d = input.replace(/[\s\-().]/g, "");
  return d === "911" ? "911" : d === "933" ? "933" : null;
}

// An extension typed into the dialer: 3 to 5 digits starting 1 to 8 (never 9, never a service code).
export function extensionNumber(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const d = input.replace(/[\s\-]/g, "");
  return /^[1-8][0-9]{2,4}$/.test(d) && !/^[1-8]11$/.test(d) ? d : null;
}

export const extensionProblem = (ext: string): string | null =>
  extensionNumber(ext) === null ? "Use 3 to 5 digits, not starting with 9 or 0, and not a code like 411 or 911." : null;

// The business's own number: the first number that is not anyone's direct line.
export function companyNumber(numbers: Array<{ e164: string; created_at?: string }>, lines: Array<Pick<Line, "direct_e164">>): string | null {
  const direct = new Set(lines.map((l) => l.direct_e164).filter(Boolean));
  const sorted = [...numbers].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.e164.localeCompare(b.e164));
  return sorted.find((n) => !direct.has(n.e164))?.e164 ?? null;
}

// Which number carries this line's 911 calls: its own direct number when it has one (that number's
// registered address follows the person), otherwise the business number (the business address).
export function emergencyNumberFor(line: Pick<Line, "direct_e164"> | null, company: string | null): string | null {
  return line?.direct_e164 ?? company;
}

export const locationText = (l: Pick<Location, "street" | "detail" | "city" | "state" | "postal">) =>
  [l.street, l.detail, `${l.city}, ${l.state} ${l.postal}`].filter((x) => x && x.trim()).join(", ");

// How long a confirmed location is trusted when the connection has not changed.
export const LOCATION_DAYS = 7;

export type Readiness =
  | { ready: true; emergencyFrom: string }
  | {
      ready: false;
      reason:
        | "no_line"
        | "line_off"
        | "notice"
        | "no_location"
        | "confirm_location"
        | "no_number"
        | "away_needs_direct"
        | "not_registered";
    };

// May this person call outside numbers? Only when 911 from their line would reach the right
// dispatch center with the right address. 911 itself is never refused (see placeEmergency).
export function outsideCallReadiness(input: {
  line: Line | null;
  noticeAccepted: boolean;
  ipHash: string | null;
  now: Date;
  company: string | null;
  numbers: NumberRow[];
  locations: Location[];
}): Readiness {
  const { line } = input;
  if (!line) return { ready: false, reason: "no_line" };
  if (!line.enabled) return { ready: false, reason: "line_off" };
  if (!input.noticeAccepted) return { ready: false, reason: "notice" };
  if (!line.location_id || !input.locations.some((l) => l.id === line.location_id)) return { ready: false, reason: "no_location" };
  const confirmed = line.location_confirmed_at ? Date.parse(line.location_confirmed_at) : NaN;
  const fresh = Number.isFinite(confirmed) && input.now.getTime() - confirmed < LOCATION_DAYS * 86_400_000;
  if (!fresh || (input.ipHash && line.location_ip_hash && input.ipHash !== line.location_ip_hash)) {
    return { ready: false, reason: "confirm_location" };
  }
  const from = emergencyNumberFor(line, input.company);
  if (!from) return { ready: false, reason: "no_number" };
  const num = input.numbers.find((n) => n.e164 === from);
  if (!num) return { ready: false, reason: "no_number" };
  // Without a number of their own, a person can only call out from the place the business number
  // is registered at.
  if (!line.direct_e164 && num.e911_location_id && num.e911_location_id !== line.location_id) {
    return { ready: false, reason: "away_needs_direct" };
  }
  if (num.e911_location_id !== line.location_id || num.e911_status !== "registered") return { ready: false, reason: "not_registered" };
  return { ready: true, emergencyFrom: from };
}

// Which number the customer sees on an outside call.
export function outsideCallerId(line: Pick<Line, "caller_id" | "direct_e164">, company: string | null, choice: unknown): string | null {
  const wanted = choice === "direct" || choice === "company" ? choice : line.caller_id;
  if (wanted === "direct" && line.direct_e164) return line.direct_e164;
  return company;
}

// The next step to bring a number's 911 registration in line with the address it should carry.
// The carrier needs the old address removed (and confirmed gone) before a new one is added.
export type CarrierStep =
  | { do: "nothing" }
  | { do: "create_address"; location: string }
  | { do: "remove" }
  | { do: "assign"; addressSid: string }
  | { do: "check" };

export function nextCarrierStep(
  num: NumberRow & { carrierAddressSid: string | null; carrierStatus: string | null },
  wantLocation: { id: string; carrier_address_sid: string | null } | null,
): CarrierStep {
  if (!wantLocation) return { do: "nothing" };
  const status = num.carrierStatus ?? "unregistered";
  // An old address the carrier already reports as unregistered no longer counts.
  const old = num.carrierAddressSid && num.carrierAddressSid !== wantLocation.carrier_address_sid;
  if (old && status === "pending-unregistration") return { do: "check" };
  if (old && status !== "unregistered") return { do: "remove" };
  const holds = old ? null : num.carrierAddressSid;
  if (!wantLocation.carrier_address_sid) return { do: "create_address", location: wantLocation.id };
  if (!holds) return { do: "assign", addressSid: wantLocation.carrier_address_sid };
  return status === "registered" ? { do: "nothing" } : { do: "check" };
}

// The carrier's emergency_address_status, in our words.
export function e911Status(carrier: string | null | undefined, holdsWanted: boolean): NumberRow["e911_status"] {
  if (!holdsWanted) return carrier && carrier !== "unregistered" ? "removing" : "none";
  if (carrier === "registered") return "registered";
  if (carrier && carrier.includes("failure")) return "failed";
  return "pending";
}

// Who is told the moment 911 is dialed: owners, admins and the extra addresses, once each.
export function emergencyRecipients(adminEmails: string[], extra: string[]): string[] {
  const seen = new Set<string>();
  for (const e of [...adminEmails, ...extra]) {
    const v = e.trim().toLowerCase();
    if (v && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) seen.add(v);
  }
  return [...seen].slice(0, 20);
}

// When someone dialed 911, in the business's own time zone and with the zone named, so nobody
// has to convert from server time in an emergency. Falls back to UTC (still named) if unknown.
export function emergencyTime(at: Date, timeZone: string | null | undefined): string {
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
  };
  try {
    if (timeZone) return at.toLocaleString("en-US", { ...opts, timeZone });
  } catch {
    // An unknown zone name: use UTC below.
  }
  return at.toLocaleString("en-US", { ...opts, timeZone: "UTC" });
}

export function emergencyEmail(input: {
  business: string;
  caller: string;
  extension: string | null;
  dialed: "911" | "933";
  callback: string | null;
  location: string;
  registered: boolean;
  when: string;
  siteUrl?: string;
}): { subject: string; text: string; html: string } {
  const test = input.dialed === "933";
  const who = input.extension ? `${input.caller} (extension ${input.extension})` : input.caller;
  const subject = test ? `911 test call (933) from ${who}` : `911 CALL from ${who} at ${input.business}`;
  const lines = [
    test ? `${who} dialed 933, the 911 test number, from the HAJIB phone.` : `${who} just dialed 911 from the HAJIB phone.`,
    "",
    `Time: ${input.when}`,
    `Callback number sent to 911: ${input.callback ?? "none"}`,
    `Location on file: ${input.location || "none on file"}`,
    input.registered ? "" : "This line's address was not registered with the carrier, so the dispatcher may ask where they are.",
    "",
    test ? "This was a test. No one was sent." : "Check on them now, and send someone to meet the responders if you can.",
  ];
  const rows: Array<[string, string]> = [
    ["Time", input.when],
    ["Callback sent to 911", input.callback ? formatPhone(input.callback) : "none"],
    ["Location on file", input.location || "none on file"],
  ];
  const html = emailLayout({
    live: true,
    preheader: test ? "A 911 test call was placed. No one was sent." : `${who} just dialed 911. Check on them now.`,
    eyebrow: `${input.business} · ${test ? "911 test" : "Emergency call"}`,
    title: test ? `${who} placed a 911 test call` : `${who} just dialed 911`,
    tone: test ? "check" : "urgent",
    meta: test ? "Dialed 933, the 911 test number, from the HAJIB phone." : "Dialed from the HAJIB phone.",
    body: [
      section(panel(test ? "This was a test. No one was sent." : "<strong>Check on them now</strong>, and send someone to meet the responders if you can.", test ? "check" : "urgent"), 20),
      section(facts(rows), 18),
      input.registered ? "" : section(panel("This line's address was not registered with the carrier, so the dispatcher may ask where they are.", "check"), 16),
    ].join(""),
    footnote: "Every owner and admin of this business gets this email when someone on the HAJIB phone dials 911 or 933.",
    siteUrl: input.siteUrl,
  });
  return { subject, text: lines.filter((l, i) => l !== "" || lines[i - 1] !== "").join("\n"), html };
}

// A ring that is still ringing and has not timed out.
export const ringLive = (r: { status: string; expires_at: string }, now: Date) =>
  r.status === "ringing" && Date.parse(r.expires_at) > now.getTime();

// The 911 notice, in plain language (47 CFR 9.11). Kept short so people actually read it.
export const E911_NOTICE = {
  en: [
    "911 works from the HAJIB phone, with limits you need to know.",
    "911 needs the internet and power. If either is down, or the HAJIB service is down, 911 will not work. Keep a cell phone or landline nearby.",
    "911 dispatchers see the address on file for your line, not where you really are. Keep it right: confirm your location when you start, and update it every time you move.",
    "If your address is wrong or missing, the call may go to a national center that will ask where you are. Say your address right away.",
    "When you dial 911, your business's owners and admins are told at once.",
  ],
  ar: [
    "يعمل الاتصال بـ911 من هاتف حاجب، مع حدود يجب أن تعرفها.",
    "يحتاج 911 إلى الإنترنت والكهرباء. إن انقطع أحدهما أو توقفت خدمة حاجب فلن يعمل 911. أبقِ هاتفًا محمولًا أو أرضيًا قريبًا منك.",
    "يرى مركز الطوارئ العنوان المسجّل لخطك، لا مكانك الحقيقي. أبقِه صحيحًا: أكّد موقعك عند البدء، وحدّثه كلما انتقلت.",
    "إن كان عنوانك خاطئًا أو غير موجود فقد تذهب المكالمة إلى مركز وطني يسألك عن مكانك. قل عنوانك فورًا.",
    "عندما تتصل بـ911 يُبلَّغ مالكو نشاطك ومسؤولوه فورًا.",
  ],
} as const;
