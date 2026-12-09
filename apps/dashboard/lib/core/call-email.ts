// The email an owner gets after each call, and the daily allowance of dashboard test calls.
// Pure: no network, no secrets. The server fills these in and sends them.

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

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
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
  const subject = oneLine(`${upset ? "Upset caller: " : urgent ? "Urgent: " : ""}New call from ${who}`, 120);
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
  const html = `<!doctype html><html><body style="margin:0;background:#f7f8fa;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0b1015">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e6eb;border-radius:12px">
<tr><td style="padding:24px 24px 8px;font-size:13px;color:#667085">${esc(orgName)}</td></tr>
<tr><td style="padding:0 24px;font-size:20px;font-weight:600">${urgent ? '<span style="color:#b42318">Urgent: </span>' : ""}New call from ${esc(who)}</td></tr>
<tr><td style="padding:6px 24px 0;font-size:14px;color:#475467">${esc(when)}${call.seconds != null ? ` &middot; ${esc(length(call.seconds))}` : ""}${call.callerName && call.caller ? ` &middot; ${esc(call.caller)}` : ""}</td></tr>
${tags.length ? `<tr><td style="padding:10px 24px 0">${tags.map((t) => `<span style="display:inline-block;margin:0 4px 4px 0;padding:2px 10px;border-radius:999px;background:#eff1f4;font-size:12px">${esc(t)}</span>`).join("")}</td></tr>` : ""}
${call.reviewReason ? `<tr><td style="padding:12px 24px 0"><div style="background:#fdf6e7;border-radius:10px;padding:10px 14px;font-size:14px;color:#7a4a04" dir="auto"><strong>Check this call:</strong> ${esc(oneLine(call.reviewReason, 300))}</div></td></tr>` : ""}
<tr><td style="padding:16px 24px"><div style="background:#e6faf6;border-radius:10px;padding:14px 16px;font-size:15px;line-height:1.55" dir="auto">${esc(summary)}</div></td></tr>
<tr><td style="padding:0 24px 24px"><a href="${esc(link)}" style="display:inline-block;background:#0b1015;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600">Open the call</a>${
    call.caller ? ` <a href="tel:${esc(call.caller)}" style="display:inline-block;margin-left:8px;color:#007a69;font-size:14px">Call back</a>` : ""
  }</td></tr>
</table>
<p style="font-size:12px;color:#667085;max-width:520px">You get this email after each call. Switch it off in Receptionist, Call handling.</p>
</td></tr></table></body></html>`;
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
