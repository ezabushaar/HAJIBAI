// Who gets which email. Pure: no network, no secrets.

export const CALL_EMAIL = ["every", "urgent", "none"] as const;
export type CallEmail = (typeof CALL_EMAIL)[number];

export const CALL_EMAIL_LABELS: Record<CallEmail, string> = {
  every: "After every call",
  urgent: "Only calls tagged urgent",
  none: "No call emails",
};

export const isCallEmail = (v: unknown): v is CallEmail => typeof v === "string" && (CALL_EMAIL as readonly string[]).includes(v);

// With no saved choice, owners and admins get every call and members get none, as before.
export const defaultCallEmail = (role: string): CallEmail => (role === "owner" || role === "admin" ? "every" : "none");

export function wantsCallEmail(role: string, saved: string | null | undefined, urgent: boolean): boolean {
  const choice = isCallEmail(saved) ? saved : defaultCallEmail(role);
  return choice === "every" || (choice === "urgent" && urgent);
}

export type DigestCounts = { orgName: string; calls: number; urgent: number; newMessages: number };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const oneLine = (s: string, max: number) => s.replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// The daily digest: the counts the database returned, nothing estimated.
export function digestEmail(d: DigestCounts, siteUrl: string) {
  const org = oneLine(d.orgName || "Your business", 80);
  const root = siteUrl.replace(/\/$/, "");
  const rows: Array<[string, string]> = [
    ["Calls in the last 24 hours", String(d.calls)],
    ["Tagged urgent", String(d.urgent)],
    ["Messages waiting", String(d.newMessages)],
  ];
  const quiet = d.calls === 0 && d.newMessages === 0;
  const subject = oneLine(quiet ? `${org}: a quiet day` : `${org}: ${plural(d.calls, "call", "calls")}, ${plural(d.newMessages, "message", "messages")} waiting`, 120);
  const text = [
    `${org}: your daily summary`,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Calls: ${root}/dashboard/calls`,
    `Messages: ${root}/dashboard/messages`,
    "",
    "Change or stop this email in Account, Notifications.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f7f8fa;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0b1015">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e6eb;border-radius:12px">
<tr><td style="padding:24px 24px 8px;font-size:13px;color:#667085">${esc(org)}</td></tr>
<tr><td style="padding:0 24px 12px;font-size:20px;font-weight:600">Your daily summary</td></tr>
${rows.map(([k, v]) => `<tr><td style="padding:6px 24px;font-size:15px"><span style="color:#475467">${esc(k)}</span><span style="float:right;font-weight:600">${esc(v)}</span></td></tr>`).join("\n")}
<tr><td style="padding:16px 24px 24px"><a href="${esc(root)}/dashboard/messages" style="display:inline-block;background:#0b1015;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600">Open messages</a> <a href="${esc(root)}/dashboard/calls" style="display:inline-block;margin-left:8px;color:#007a69;font-size:14px">See calls</a></td></tr>
</table>
<p style="font-size:12px;color:#667085;max-width:520px">Change or stop this email in Account, Notifications.</p>
</td></tr></table></body></html>`;
  return { subject, text, html };
}
