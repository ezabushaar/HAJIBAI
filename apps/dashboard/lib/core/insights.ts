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
  // Calls the receptionist asked the owner to check.
  toCheck?: Array<{ id: string; name: string; reason: string }>;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// The morning digest. What owners asked for, in this order and nothing else: what was caught,
// orders, anything urgent, who to call back, and calls worth a look. Empty sections are left out.
export function briefingEmail(b: BriefingInput) {
  const base = b.siteUrl.replace(/\/$/, "");
  const urgent = b.newMessages.filter((m) => m.urgent);
  const later = b.newMessages.filter((m) => !m.urgent);
  const check = (b.toCheck ?? []).slice(0, 5);
  const owed = b.newMessages.length;
  const subject = urgent.length
    ? `${plural(urgent.length, "urgent caller is", "urgent callers are")} waiting for a call back`
    : owed
      ? `${plural(owed, "caller is", "callers are")} waiting for a call back`
      : check.length
        ? `${plural(check.length, "call", "calls")} to check`
        : `Last 24 hours: ${plural(b.calls, "call", "calls")} answered`;
  const caught = [
    `${plural(b.calls, "call", "calls")} answered`,
    b.leads ? plural(b.leads, "new lead", "new leads") : null,
    b.complaints ? plural(b.complaints, "upset caller", "upset callers") : null,
    b.estimateCents != null ? `about ${money(b.estimateCents)} in leads (estimate)` : null,
  ].filter(Boolean) as string[];

  type Row = { title: string; note?: string; body?: string; href?: string };
  type Section = { heading: string; rows: Row[]; link?: { href: string; label: string } };
  const msgRow = (m: BriefingInput["newMessages"][number]): Row => ({
    title: m.name,
    note: m.overdue ? "Over a day" : undefined,
    body: clip(m.body, 160),
  });
  const sections: Section[] = [];
  if (b.orders) sections.push({ heading: `Orders: ${b.orders}`, rows: [], link: { href: `${base}/dashboard/messages`, label: "See orders" } });
  if (urgent.length) sections.push({ heading: "Urgent", rows: urgent.slice(0, 5).map(msgRow), link: { href: `${base}/dashboard/messages`, label: "Open messages" } });
  if (later.length) {
    sections.push({
      heading: `Call back: ${later.length}`,
      rows: later.slice(0, 6).map(msgRow),
      link: { href: `${base}/dashboard/messages`, label: "Open messages" },
    });
  }
  if (check.length) {
    sections.push({
      heading: `Check: ${check.length}`,
      rows: check.map((c) => ({ title: c.name, body: clip(c.reason, 160), href: `${base}/dashboard/calls?id=${c.id}` })),
      link: { href: `${base}/dashboard/calls?check=1`, label: "See calls to check" },
    });
  }

  const text = [
    `${b.orgName}: your daily digest`,
    "",
    `Caught: ${caught.join(", ")}.`,
    ...sections.flatMap((sec) => [
      "",
      `${sec.heading}`,
      ...sec.rows.map((r) => `- ${r.title}${r.note ? ` (${r.note.toLowerCase()})` : ""}${r.body ? `: ${r.body}` : ""}${r.href ? ` ${r.href}` : ""}`),
      sec.link ? sec.link.href : "",
    ]),
    owed ? "" : "\nNobody is waiting for a call back.",
    "",
    `Open your dashboard: ${base}/dashboard`,
    "",
    "Switch this email off in Receptionist, Smart features.",
  ]
    .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
    .join("\n");

  const sectionHtml = sections
    .map(
      (sec) => `<tr><td style="padding:18px 24px 0"><div style="font-size:13px;font-weight:600;color:#0b1015">${esc(sec.heading)}</div>${sec.rows
        .map(
          (r) =>
            `<div style="border-top:1px solid #eff1f4;margin-top:8px;padding-top:8px"><div style="font-size:14px;font-weight:600" dir="auto">${
              r.href ? `<a href="${esc(r.href)}" style="color:#0b1015">${esc(r.title)}</a>` : esc(r.title)
            }${r.note ? ` <span style="color:#9a5b05;font-weight:500">${esc(r.note)}</span>` : ""}</div>${
              r.body ? `<div style="font-size:14px;color:#475467" dir="auto">${esc(r.body)}</div>` : ""
            }</div>`,
        )
        .join("")}${sec.link ? `<div style="padding-top:8px"><a href="${esc(sec.link.href)}" style="font-size:13px;color:#0b1015">${esc(sec.link.label)}</a></div>` : ""}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html><body style="margin:0;background:#f7f8fa;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0b1015">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border:1px solid #e2e6eb;border-radius:12px">
<tr><td style="padding:24px 24px 4px;font-size:13px;color:#667085">${esc(b.orgName)} &middot; Daily digest</td></tr>
<tr><td style="padding:0 24px;font-size:20px;font-weight:600">${esc(subject)}</td></tr>
<tr><td style="padding:8px 24px 0;font-size:14px;color:#475467">Caught: ${esc(caught.join(", "))}.</td></tr>
${sectionHtml}${owed ? "" : '<tr><td style="padding:16px 24px 0;font-size:14px;color:#475467">Nobody is waiting for a call back.</td></tr>'}
<tr><td style="padding:20px 24px 24px"><a href="${esc(base)}/dashboard" style="display:inline-block;background:#0b1015;color:#fff;text-decoration:none;padding:10px 16px;border-radius:999px;font-size:14px;font-weight:600">Open dashboard</a></td></tr>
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
