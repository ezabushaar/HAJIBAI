// The numbers that show an owner what HAJIB is worth: the revenue estimate, how fast callers are
// called back, a health score for the receptionist, and the morning briefing email. Pure.
import { BRAND, button, emailLayout, esc, panel, section } from "./email-layout";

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
  // The weekly summary uses the same email, about the last 7 days.
  period?: "day" | "week";
};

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
        : `${b.period === "week" ? "Last 7 days" : "Last 24 hours"}: ${plural(b.calls, "call", "calls")} answered`;
  const caught = [
    `${plural(b.calls, "call", "calls")} answered`,
    b.leads ? plural(b.leads, "new lead", "new leads") : null,
    b.complaints ? plural(b.complaints, "upset caller", "upset callers") : null,
    b.estimateCents != null ? `about ${money(b.estimateCents)} in leads (estimate)` : null,
  ].filter(Boolean) as string[];

  type Row = { title: string; note?: string; body?: string; href?: string };
  type Section = { heading: string; urgent?: boolean; rows: Row[]; link?: { href: string; label: string } };
  const msgRow = (m: BriefingInput["newMessages"][number]): Row => ({
    title: m.name,
    note: m.overdue ? "Over a day" : undefined,
    body: clip(m.body, 160),
    href: `${base}/dashboard/messages`,
  });
  const sections: Section[] = [];
  if (b.orders) sections.push({ heading: plural(b.orders, "order taken", "orders taken"), rows: [], link: { href: `${base}/dashboard/messages`, label: "See orders" } });
  if (urgent.length) sections.push({ heading: plural(urgent.length, "urgent caller", "urgent callers"), urgent: true, rows: urgent.slice(0, 5).map(msgRow), link: { href: `${base}/dashboard/messages`, label: "Open urgent messages" } });
  if (later.length) {
    sections.push({
      heading: plural(later.length, "caller to call back", "callers to call back"),
      rows: later.slice(0, 6).map(msgRow),
      link: { href: `${base}/dashboard/messages`, label: "Open messages" },
    });
  }
  if (check.length) {
    sections.push({
      heading: plural(check.length, "call to check", "calls to check"),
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
      ...sec.rows.map((r) => `- ${r.title}${r.note ? ` (${r.note.toLowerCase()})` : ""}${r.body ? `: ${r.body}` : ""}${r.href && r.href !== sec.link?.href ? ` ${r.href}` : ""}`),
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

  const tiles: Array<[number, string, boolean]> = [
    [b.calls, b.calls === 1 ? "call answered" : "calls answered", false],
    [b.leads, b.leads === 1 ? "new lead" : "new leads", false],
    ...(b.orders ? ([[b.orders, b.orders === 1 ? "order" : "orders", false]] as Array<[number, string, boolean]>) : []),
    [owed, "waiting on you", urgent.length > 0],
  ];
  const tileWidth = `${Math.floor(100 / tiles.length)}%`;
  const kpi = (n: number, label: string, hot: boolean, i: number) =>
    `<td class="${hot ? "hb-tile-hot" : "hb-tile"} hb-t${i + 1}" width="${tileWidth}" bgcolor="${hot ? BRAND.redSoft : BRAND.ground}" style="padding:14px 8px;background:${hot ? BRAND.redSoft : BRAND.ground};border-radius:16px;text-align:center"><div class="${hot ? "hb-red" : "hb-ink"}" style="font-size:28px;font-weight:500;letter-spacing:-0.035em;color:${hot ? BRAND.red : BRAND.ink}">${n}</div><div class="hb-muted" style="font-size:12px;color:${BRAND.muted}">${esc(label)}</div></td>`;
  const gap = '<td width="8" style="width:8px;min-width:8px;font-size:0;line-height:0">&nbsp;</td>';
  const stats = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${tiles.map(([n, l, hot], i) => kpi(n, l, hot, i)).join(gap)}</tr></table>`;
  // In the email the orders count is a tile and each row opens its own page, so the sections carry no extra links.
  const sectionHtml = sections
    .filter((sec) => sec.rows.length)
    .map((sec) =>
      section(
        `<div class="${sec.urgent ? "hb-red" : "hb-faint"}" style="font-size:13px;font-weight:600;color:${sec.urgent ? BRAND.red : BRAND.faint}">${esc(sec.heading)}</div>${sec.rows
          .map(
            (r) =>
              `<div class="hb-rule hb-row" style="border-top:1px solid ${BRAND.line};margin-top:10px;padding-top:10px"><div class="hb-ink" style="font-size:15px;font-weight:600" dir="auto">${
                r.href ? `<a class="hb-link" href="${esc(r.href)}" style="color:${BRAND.tealInk};text-decoration:none">${esc(r.title)}</a>` : esc(r.title)
              }${r.note ? ` <span class="hb-badge-check" style="display:inline-block;margin-left:4px;padding:0 7px;border-radius:999px;border:1px solid #f7dc9c;background:${BRAND.amberSoft};color:${BRAND.amber};font-size:11px;font-weight:600">${esc(r.note)}</span>` : ""}</div>${
                r.body ? `<div class="hb-muted" style="font-size:14px;line-height:1.5;color:${BRAND.muted};padding-top:2px" dir="auto">${esc(r.body)}</div>` : ""
              }</div>`,
          )
          .join("")}`,
        24,
      ),
    )
    .join("");
  const extra = [
    b.complaints ? plural(b.complaints, "upset caller", "upset callers") : null,
    b.estimateCents != null ? `about ${money(b.estimateCents)} in leads (estimate)` : null,
  ].filter(Boolean) as string[];
  const html = emailLayout({
    live: true,
    preheader: `Caught: ${caught.join(", ")}.`,
    eyebrow: `${b.orgName} · Daily digest`,
    title: subject,
    tone: "normal",
    meta: extra.length ? `Also: ${extra.join(", ")}.` : undefined,
    body: `${section(stats, 20)}${sectionHtml}${owed ? "" : section(panel("Nobody is waiting for a call back."), 20)}`,
    actions: button(`${base}/dashboard`, "Open your dashboard"),
    footnote: b.period === "week" ? "You get this summary every Monday morning." : "You get this digest each morning.",
    settings: b.period === "week"
      ? { href: `${base}/dashboard/settings/calls#emails`, label: "Turn off the weekly summary" }
      : { href: `${base}/dashboard/settings/smart`, label: "Turn off the morning digest" },
    siteUrl: base,
  });
  return { subject, text, html };
}

// Is it time for this organization's briefing? Once a day, at or after 7 in the morning there.
// Is it time for the weekly summary? Monday, at or after 7 in the morning there, once a week.
export function weeklyDue(timeZone: string, lastSentOn: string | null, now = new Date()) {
  const { due, today } = briefingDue(timeZone, lastSentOn, now);
  let weekday = now.getUTCDay();
  try {
    const name = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(now);
    weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
  } catch {}
  return { due: due && weekday === 1, today };
}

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
