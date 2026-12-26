// What a business can ask for when it picks a number (area code, state, city, a kind of easy
// number, digits it should contain) and how that turns into carrier searches. Pure: the searches
// are run elsewhere, so this can be tested without the network.
import { byMemorable, containsDigits, matchesPattern, PATTERN_KINDS, type PatternKind } from "./memorable";
import type { AvailableNumber } from "./twilio";

export type Depth = 0 | 1 | 2;

export type NumberSearch = {
  areaCode: string | null;
  state: string | null;
  postalCode?: string | null;
  city?: string | null;
  pattern?: PatternKind | null;
  contains?: string | null;
  // 0 the first look, 1 "show more", 2 the widest search the carrier allows.
  depth?: Depth;
};

// How many numbers each depth shows.
export const SHOW_AT_DEPTH: Record<Depth, number> = { 0: 24, 1: 60, 2: 150 };

export function parseCity(raw: string | undefined): string | null {
  const v = (raw ?? "").replace(/\s+/g, " ").trim();
  return v && v.length <= 40 && /^[\p{L}][\p{L} .'-]*$/u.test(v) ? v : null;
}

export function parsePattern(raw: string | undefined): PatternKind | null {
  return PATTERN_KINDS.includes(raw as PatternKind) ? (raw as PatternKind) : null;
}

// Two to seven digits, like 7000.
export function parseContains(raw: string | undefined): string | null {
  const v = (raw ?? "").replace(/\D/g, "");
  return v.length >= 2 && v.length <= 7 ? v : null;
}

export function parseDepth(raw: string | undefined): Depth {
  return raw === "2" ? 2 : raw === "1" ? 1 : 0;
}

export type CarrierQuery = {
  areaCode?: string | null;
  state?: string | null;
  locality?: string | null;
  contains?: string | null;
  endsWith?: string | null;
  limit: number;
};

const ASCENDING = ["0123", "1234", "2345", "3456", "4567", "5678", "6789"];
const DESCENDING = ["9876", "8765", "7654", "6543", "5432", "4321", "3210"];

// The Telnyx searches for one request. Telnyx gives at most 500 numbers a search and no next
// page, so rarer kinds of number get searches of their own, and the widest look splits the
// area code by last digit.
export function telnyxPlan(q: NumberSearch): CarrierQuery[] {
  const depth = q.depth ?? 0;
  const base = { areaCode: q.areaCode, state: q.state, locality: q.city ?? null };
  const plan: CarrierQuery[] = [q.contains ? { ...base, contains: q.contains, limit: 500 } : { ...base, limit: depth === 0 ? 100 : 500 }];
  if (q.pattern === "ending") plan.push({ ...base, endsWith: "00", limit: 500 });
  if (q.pattern === "repeat") for (const d of "0123456789") plan.push({ ...base, contains: d.repeat(3), limit: depth === 0 ? 30 : 100 });
  if (q.pattern === "sequence") {
    for (const run of depth === 0 ? ASCENDING : [...ASCENDING, ...DESCENDING]) plan.push({ ...base, contains: run, limit: depth === 0 ? 20 : 60 });
  }
  if (depth === 2 && !q.contains && !q.pattern) for (const d of "0123456789") plan.push({ ...base, endsWith: d, limit: 500 });
  return plan;
}

// One list from many searches: no repeats, only what was asked for, easiest to remember first.
export function refine(found: readonly AvailableNumber[], q: NumberSearch): AvailableNumber[] {
  const seen = new Set<string>();
  const out: AvailableNumber[] = [];
  for (const n of found) {
    if (seen.has(n.e164)) continue;
    seen.add(n.e164);
    if (q.areaCode && !n.e164.startsWith(`+1${q.areaCode}`)) continue;
    if (q.city && n.locality && n.locality.toLowerCase() !== q.city.toLowerCase()) continue;
    if (q.pattern && !matchesPattern(n.e164, q.pattern)) continue;
    if (q.contains && !containsDigits(n.e164, q.contains)) continue;
    out.push(n);
  }
  return byMemorable(out);
}
