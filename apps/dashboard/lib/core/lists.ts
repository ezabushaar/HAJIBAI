// Pure helpers for the dashboard's lists: paging, call filters, search, bulk ids, the weekly
// numbers on the home page and grouping the questions callers asked. No database access here.
import { TAG_LABELS } from "./csv";

export const PAGE_SIZE = 50;
const MAX_PAGE = 200;

export function parsePage(raw: string | undefined): number {
  if (!raw || !/^\d+$/.test(raw)) return 1;
  return Math.min(MAX_PAGE, Math.max(1, Number(raw)));
}

export const pageRange = (page: number, size: number = PAGE_SIZE): [number, number] => [(page - 1) * size, page * size - 1];

export const pageCount = (total: number | null | undefined, size: number = PAGE_SIZE) => Math.max(1, Math.ceil((total ?? 0) / size));

// How a call ended, as the agent records it.
export const ENDED_KEYS = ["caller_hung_up", "receptionist_ended", "silence", "time_limit", "loop"] as const;

export type CallFilter = {
  from: string | null;
  to: string | null;
  tag: string | null;
  ended: string | null;
  caller: string | null;
  page: number;
};

function realDay(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : null;
}

export function parseCallFilter(sp: Record<string, string | undefined>): CallFilter {
  let from = realDay(sp.from);
  let to = realDay(sp.to);
  if (from && to && from > to) [from, to] = [to, from];
  const digits = (sp.caller ?? "").replace(/\D/g, "").slice(0, 15);
  return {
    from,
    to,
    tag: sp.tag && sp.tag in TAG_LABELS ? sp.tag : null,
    ended: sp.ended && (ENDED_KEYS as readonly string[]).includes(sp.ended) ? sp.ended : null,
    caller: digits.length >= 3 ? digits : null,
    page: parsePage(sp.page),
  };
}

export const hasFilters = (f: CallFilter) => !!(f.from || f.to || f.tag || f.ended || f.caller);

// A link to the calls page with the current filters, changing only what is given.
export function callFilterHref(f: CallFilter, change: { page?: number; id?: string }): string {
  const params = new URLSearchParams();
  for (const key of ["from", "to", "tag", "ended", "caller"] as const) {
    const value = f[key];
    if (value) params.set(key, value);
  }
  const page = change.page ?? f.page;
  if (page > 1) params.set("page", String(page));
  if (change.id) params.set("id", change.id);
  const qs = params.toString();
  return qs ? `/dashboard/calls?${qs}` : "/dashboard/calls";
}

// The offset of a time zone from UTC at an instant, in milliseconds.
function zoneOffset(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - instant;
}

// Midnight at the start of a day in the business's own time zone, as a UTC timestamp.
export function dayStart(day: string, timeZone: string): string {
  const guess = Date.parse(`${day}T00:00:00Z`);
  try {
    let at = guess - zoneOffset(guess, timeZone);
    at = guess - zoneOffset(at, timeZone);
    return new Date(at).toISOString();
  } catch {
    return new Date(guess).toISOString();
  }
}

export const nextDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// Text safe to put inside a PostgREST ilike filter: no wildcards, commas, quotes or brackets.
export function searchTerm(raw: string | undefined): string {
  const clean = (raw ?? "")
    .replace(/[%_,()\\*:"'.]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .trim();
  return clean.length >= 2 ? clean : "";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseIds(values: unknown[], max = 100): string[] {
  const out: string[] = [];
  for (const v of values) {
    if (typeof v === "string" && UUID.test(v) && !out.includes(v)) out.push(v);
    if (out.length >= max) break;
  }
  return out;
}

const WEEK = 7 * 86_400_000;

// Calls in the last seven days against the seven before. No percentage when there is nothing to
// compare against, so the page never shows a made-up figure.
export function weekCompare(rows: { started_at: string }[], now: number = Date.now()) {
  let thisWeek = 0;
  let lastWeek = 0;
  for (const r of rows) {
    const age = now - Date.parse(r.started_at);
    if (age < 0) continue;
    if (age < WEEK) thisWeek++;
    else if (age < 2 * WEEK) lastWeek++;
  }
  const change = lastWeek ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : null;
  return { thisWeek, lastWeek, change };
}

export function hourLabel(hour: number) {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? "AM" : "PM"}`;
}

export function busiestHour(rows: { started_at: string }[], timeZone: string) {
  if (!rows.length) return null;
  const counts = new Array<number>(24).fill(0);
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone });
  } catch {
    fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "UTC" });
  }
  for (const r of rows) {
    const h = Number(fmt.format(new Date(r.started_at))) % 24;
    counts[h] = (counts[h] ?? 0) + 1;
  }
  let hour = 0;
  for (let h = 1; h < 24; h++) if ((counts[h] ?? 0) > (counts[hour] ?? 0)) hour = h;
  return { hour, count: counts[hour] ?? 0, label: hourLabel(hour) };
}

const STOP = new Set(
  "a an and are at be can do does for from have how i in is it me my of on or the to we what when where which who will with you your".split(" "),
);

function words(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (STOP.has(raw)) continue;
    out.add(raw.length > 3 && raw.endsWith("s") && !raw.endsWith("ss") ? raw.slice(0, -1) : raw);
  }
  return out;
}

function overlap(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let both = 0;
  for (const w of a) if (b.has(w)) both++;
  return both / (a.size + b.size - both);
}

export type Gap = { id: string; question: string; times: number };
export type GapGroup<G extends Gap = Gap> = { lead: G; members: G[]; total: number };

// Puts questions that use mostly the same words together, so "Are you open Sunday" and "Do you
// open on Sundays?" read as one question asked eight times.
export function groupQuestions<G extends Gap>(gaps: G[], threshold = 0.6): GapGroup<G>[] {
  const sorted = [...gaps].sort((a, b) => b.times - a.times);
  const groups: { key: Set<string>; members: G[] }[] = [];
  for (const gap of sorted) {
    const key = words(gap.question);
    const home = groups.find((g) => overlap(g.key, key) >= threshold);
    if (home) home.members.push(gap);
    else groups.push({ key, members: [gap] });
  }
  return groups
    .map((g) => ({ lead: g.members[0] as G, members: g.members, total: g.members.reduce((s, m) => s + m.times, 0) }))
    .sort((a, b) => b.total - a.total);
}

// Tags typed into a contact's tag box: lower case, no repeats, at most 10 of up to 30 characters.
// Anything past those limits is dropped rather than refused, so a save never loses the name or notes.
export function contactTags(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const t = part.replace(/\s+/g, " ").trim().toLowerCase();
    if (t && t.length <= 30 && !out.includes(t)) out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}
