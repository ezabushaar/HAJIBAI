// The email an owner gets after each call, and the daily allowance of dashboard test calls.
// Pure: no network, no secrets. The server fills these in and sends them.
import { button, chips, emailLayout, esc, panel, section, textLink } from "./email-layout";

// No platform-wide caps on test calls for now; limits will come per plan later.
export const TEST_CALLS_PER_DAY = Number.POSITIVE_INFINITY;
export const TEST_CALL_MINUTES = 5;

export const testCallsLeft = (usedToday: number) => Math.max(0, TEST_CALLS_PER_DAY - Math.max(0, usedToday));

const TAGS: Record<string, string> = {
  new_lead: "New lead",
  existing_customer: "Customer",
  urgent: "Urgent",
  complaint: "Upset caller",
  order: "Order",
  spam: "Spam",
  wrong_number: "Wrong number",
};

export type CallForEmail = {
  id: string;
  caller: string | null;
  callerName?: string | null;
  startedAt: string;
  seconds: number | null;
  summary: string | null;
  tags: string[] | null;
  timeZone: string;
  reviewReason?: string | null; // the receptionist asked the owner to check this call
};

const clipText = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 3).trimEnd()}...` : s);
// Keeps a header line to one short line: no line breaks can be smuggled into the subject.
const oneLine = (s: string, max: number) => s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

function at(iso: string, timeZone: string) {
  const d = new Date(iso);
  try {
    return d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone });
  } catch {
    return d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  }
}

const length = (s: number | null) => (s == null ? "" : s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`);

export function callEmail(call: CallForEmail, orgName: string, siteUrl: string) {
  const who = oneLine(call.callerName || call.caller || "Unknown caller", 80);
  const tags = (call.tags ?? []).map((t) => TAGS[t]).filter(Boolean);
  const upset = (call.tags ?? []).includes("complaint");
  const urgent = upset || (call.tags ?? []).includes("urgent");
  // Safe preview (design v6): the subject and preheader can show on a locked phone, so they name
  // the business, not the caller. Who called and what they said are in the email body.
  const subject = oneLine(`${upset ? "Upset caller: " : urgent ? "Urgent: " : ""}New call for ${orgName}`, 120);
  const link = `${siteUrl.replace(/\/$/, "")}/dashboard/calls?id=${encodeURIComponent(call.id)}`;
  const when = at(call.startedAt, call.timeZone);
  const summary = call.summary?.trim() || "No summary for this call. Turn on transcripts to get one.";
  const lines = [
    `${orgName}: new call`,
    "",
    `From: ${who}${call.callerName && call.caller ? ` (${call.caller})` : ""}`,
    `When: ${when}${call.seconds != null ? `, ${length(call.seconds)}` : ""}`,
    tags.length ? `Tags: ${tags.join(", ")}` : null,
    call.reviewReason ? `Check this call: ${oneLine(call.reviewReason, 300)}` : null,
    "",
    summary,
    "",
    `Open the call: ${link}`,
    call.caller ? `Call back: ${call.caller}` : null,
    "",
    "You get this email after each call. Switch it off in Receptionist, Call handling.",
  ].filter((l) => l !== null);
  const tone = urgent ? "urgent" : call.reviewReason ? "check" : "normal";
  const body = [
    // "Urgent" is already the badge at the top, so it is not repeated as a tag.
    tags.filter((t) => t !== "Urgent").length ? section(chips(tags.filter((t) => t !== "Urgent"), ["Upset caller"]), 14) : "",
    section(panel(esc(summary), upset ? "urgent" : "normal"), 20),
    // One callout: the summary. What the owner should check follows as a single amber line.
    call.reviewReason ? section(`<div class="hb-red" style="font-size:14px;line-height:1.5;color:#b54708" dir="auto"><strong>Check this call:</strong> ${esc(oneLine(call.reviewReason, 300))}</div>`, 14) : "",
  ].join("");
  const html = emailLayout({
    live: true,
    wave: true,
    preheader: "Open it to see who called and what they needed.",
    eyebrow: `${orgName} · New call`,
    title: who,
    tone,
    meta: `${when}${call.seconds != null ? ` · ${length(call.seconds)}` : ""}`,
    body,
    actions: `${button(link, "Open the call", urgent ? "urgent" : "normal")}${call.caller ? `${textLink(`tel:${call.caller.replace(/[^\d+]/g, "")}`, call.callerName ? `Call back ${call.caller}` : "Call back")}` : ""}`,
    footnote: "You get this email after each call.",
    settings: { href: `${siteUrl.replace(/\/$/, "")}/dashboard/settings/calls`, label: "Turn off call emails" },
    siteUrl,
  });
  return { subject, text: lines.join("\n"), html };
}

export const PHONE_TESTS_PER_DAY = Number.POSITIVE_INFINITY;

// A number the receptionist may call for an owner's test: US or Canada only, never premium (900,
// 976) or service (N11) numbers. Returns +1XXXXXXXXXX or null.
export function testCallNumber(raw: string): string | null {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 10) digits = `1${digits}`;
  const n = `+${digits}`;
  if (!/^\+1[2-9]\d{2}[2-9]\d{6}$/.test(n)) return null;
  const area = n.slice(2, 5);
  if (area === "900" || area === "976" || area.slice(1) === "11") return null;
  return n;
}

// The owner's choice of which calls are emailed: every call, only urgent and upset callers, or none.
export function shouldEmailCall(mode: string, tags: string[] | null | undefined): boolean {
  if (mode === "off") return false;
  if (mode !== "important") return true;
  const t = tags ?? [];
  return t.includes("urgent") || t.includes("complaint");
}
