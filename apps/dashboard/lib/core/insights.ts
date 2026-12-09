// The numbers that show an owner what HAJIB is worth: the revenue estimate, how fast callers are
// called back, a health score for the receptionist, and the morning briefing email. Pure.

export const OVERDUE_HOURS = 24;

export type Msg = { created_at: string; done_at?: string | null; status: string; kind?: string | null };

export const isOverdue = (m: Msg, now = Date.now(), hours = OVERDUE_HOURS) =>
  m.status !== "done" && now - Date.parse(m.created_at) > hours * 3_600_000;

// Revenue estimate: leads the receptionist caught x the owner's close rate x their average job.
// Null until the owner has entered both numbers, so nothing is ever shown from a made-up average.
export function revenueEstimate(leads: number, jobValueCents: number, closeRate: number): number | null {
  if (!jobValueCents || !closeRate || leads < 0) return null;
  return Math.round((leads * jobValueCents * Math.min(100, Math.max(0, closeRate))) / 100);
}

export const money = (cents: number) =>
  `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: cents >= 100_000 ? 0 : 2, minimumFractionDigits: 0 })}`;

// Of the messages left at least a day ago (or already done), how many were done within a day.
export function callbackScore(messages: Msg[], now = Date.now()) {
  const day = OVERDUE_HOURS * 3_600_000;
  let counted = 0;
  let fast = 0;
  let overdue = 0;
  for (const m of messages) {
    const left = Date.parse(m.created_at);
    if (!Number.isFinite(left)) continue;
    if (isOverdue(m, now)) overdue++;
    const done = m.status === "done" && m.done_at ? Date.parse(m.done_at) : null;
    if (done != null || now - left > day) {
      counted++;
      if (done != null && done - left <= day) fast++;
    }
  }
  return { counted, fast, overdue, percent: counted ? Math.round((fast / counted) * 100) : null };
}

export type HealthInput = {
  greeting: boolean;
  published: boolean;
  hours: number;
  approvedKnowledge: number;
  openGaps: number;
  callReasons: number;
  about: boolean;
  overdue: number;
  hangUpShare: number | null; // 0..1 over recent calls, null when too few calls
};

// key names the item for translation (health.fix.<key> in the dashboard dictionaries).
export type HealthItem = { key: string; ok: boolean; label: string; fix: string; href: string; weight: number; count?: number };

// What makes callers get good answers, each worth some points. Every item says how to fix it.
export function healthScore(h: HealthInput) {
  const items: HealthItem[] = [
    { key: "greeting", ok: h.greeting && h.published, label: "Greeting approved and live", fix: "Write and approve your greeting", href: "/dashboard/settings", weight: 20 },
    { key: "hours", ok: h.hours > 0, label: "Opening hours set", fix: "Add your opening hours", href: "/dashboard/settings/hours", weight: 15 },
    { key: "knowledge", ok: h.approvedKnowledge >= 5, label: "At least 5 approved answers", fix: "Read your website or add answers", href: "/dashboard/knowledge", weight: 20 },
    { key: "gaps", count: h.openGaps, ok: h.openGaps === 0, label: "No unanswered caller questions", fix: `Answer ${h.openGaps} caller ${h.openGaps === 1 ? "question" : "questions"}`, href: "/dashboard/knowledge", weight: 15 },
    { key: "reasons", ok: h.callReasons > 0, label: "Call reasons set", fix: "Add the reasons people call", href: "/dashboard/settings/calls", weight: 10 },
    { key: "about", ok: h.about, label: "Business description written", fix: "Describe your business", href: "/dashboard/settings", weight: 10 },
    { key: "callbacks", count: h.overdue, ok: h.overdue === 0, label: "No overdue callbacks", fix: `Call back ${h.overdue} ${h.overdue === 1 ? "caller" : "callers"}`, href: "/dashboard/messages", weight: 5 },
    {
      key: "hangups",
      ok: h.hangUpShare == null || h.hangUpShare < 0.3,
      label: "Few callers hang up early",
      fix: "Many callers hang up early. Shorten your greeting",
      href: "/dashboard/settings",
      weight: 5,
    },
  ];
  const score = items.reduce((s, i) => s + (i.ok ? i.weight : 0), 0);
  return { score, items, todo: items.filter((i) => !i.ok) };
}

export type BriefingInput = {
  orgName: string;
  calls: number;
  leads: number;
  complaints: number;
  orders: number;
  newMessages: Array<{ name: string; body: string; urgent: boolean; overdue: boolean }>;
  estimateCents: number | null;
  siteUrl: string;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

// The morning email: yesterday in one glance, and who still needs a call back.
export function briefingEmail(b: BriefingInput) {
  const base = b.siteUrl.replace(/\/$/, "");
  const owed = b.newMessages.length;
  const subject = owed
    ? `${owed} ${owed === 1 ? "caller is" : "callers are"} waiting for a call back`
    : `Last 24 hours: ${b.calls} ${b.calls === 1 ? "call" : "calls"} answered`;
  const facts = [
    `${b.calls} ${b.calls === 1 ? "call" : "calls"} answered`,
    b.leads ? `${b.leads} new ${b.leads === 1 ? "lead" : "leads"}` : null,
    b.orders ? `${b.orders} ${b.orders === 1 ? "order" : "orders"}` : null,
    b.complaints ? `${b.complaints} upset ${b.complaints === 1 ? "caller" : "callers"}` : null,
    b.estimateCents != null ? `about ${money(b.estimateCents)} in leads (estimate)` : null,
  ].filter(Boolean) as string[];
  const list = b.newMessages.slice(0, 8);
  const text = [
    `${b.orgName}: your morning briefing`,
    "",
    `Last 24 hours: ${facts.join(", ")}.`,
    "",
    owed ? "Waiting for a call back:" : "Nobody is waiting for a call back.",
    ...list.map((m) => `- ${m.name}${m.urgent ? " (urgent)" : ""}${m.overdue ? " (over a day)" : ""}: ${clip(m.body, 120)}`),
    owed > list.length ? `...and ${owed - list.length} more.` : "",
    "",
    `Open your messages: ${base}/dashboard/messages`,
    "",
    "Switch this email off in Receptionist, Smart features.",
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f7f8fa;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0b1015">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border:1px solid #e2e6eb;border-radius:12px">
<tr><td style="padding:24px 24px 4px;font-size:13px;color:#667085">${esc(b.orgName)} &middot; Morning briefing</td></tr>
<tr><td style="padding:0 24px;font-size:20px;font-weight:600">${esc(subject)}</td></tr>
<tr><td style="padding:8px 24px 0;font-size:14px;color:#475467">Last 24 hours: ${esc(facts.join(", "))}.</td></tr>
<tr><td style="padding:16px 24px 0">${
    list.length
      ? list
          .map(
            (m) =>
              `<div style="border-top:1px solid #eff1f4;padding:10px 0"><div style="font-weight:600;font-size:14px">${esc(m.name)}${
                m.urgent ? ' <span style="color:#b42318;font-weight:500">Urgent</span>' : ""
              }${m.overdue ? ' <span style="color:#9a5b05;font-weight:500">Over a day</span>' : ""}</div><div style="font-size:14px;color:#475467" dir="auto">${esc(clip(m.body, 160))}</div></div>`,
          )
          .join("")
      : '<div style="font-size:14px;color:#475467">Nobody is waiting for a call back.</div>'
  }</td></tr>
<tr><td style="padding:16px 24px 24px"><a href="${esc(base)}/dashboard/messages" style="display:inline-block;background:#0b1015;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px;font-weight:600">Open messages</a></td></tr>
</table><p style="font-size:12px;color:#667085">Switch this email off in Receptionist, Smart features.</p></td></tr></table></body></html>`;
  return { subject, text, html };
}

// Is it time for this organization's briefing? Once a day, at or after 7 in the morning there.
export function briefingDue(timeZone: string, lastSentOn: string | null, now = new Date()) {
  let today: string;
  let hour: number;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    today = `${get("year")}-${get("month")}-${get("day")}`;
    hour = Number(get("hour"));
  } catch {
    today = now.toISOString().slice(0, 10);
    hour = now.getUTCHours();
  }
  return { due: hour >= 7 && lastSentOn !== today, today };
}
