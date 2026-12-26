// How easy a phone number is to remember, so the easiest ones are shown first when a business picks
// a number. Only the seven digits after the area code count. Higher is easier; 0 is an ordinary
// number. Pure, so it can be tested without the network.

// The kinds of number a business can ask for in the search.
export type PatternKind = "repeat" | "sequence" | "ending";
export const PATTERN_KINDS: readonly PatternKind[] = ["repeat", "sequence", "ending"];

// What makes a number easy, for the labels next to it: the kind and the digits that show it.
export type MemorableTag = { tag: "repeat" | "sequence" | "ending" | "pair" | "mirror"; digits: string };

const seven = (e164: string): string | null => {
  const all = e164.replace(/\D/g, "");
  return all.length >= 10 ? all.slice(-7) : null;
};

function isStraightRun(digits: string): boolean {
  const n = [...digits].map(Number);
  const up = n.every((d, i) => i === 0 || d === n[i - 1]! + 1);
  const down = n.every((d, i) => i === 0 || d === n[i - 1]! - 1);
  return up || down;
}

// The longest straight run of four or more digits (1234, 9876) in the seven digits, or null.
function straightRun(s: string): string | null {
  for (let len = 7; len >= 4; len--) {
    for (let i = 0; i + len <= s.length; i++) {
      const part = s.slice(i, i + len);
      if (isStraightRun(part)) return part;
    }
  }
  return null;
}

export function memorableTags(e164: string): MemorableTag[] {
  const s = seven(e164);
  if (!s) return [];
  const last4 = s.slice(3);
  const tags: MemorableTag[] = [];
  for (const m of s.matchAll(/(\d)\1{2,}/g)) tags.push({ tag: "repeat", digits: m[0] });
  if (s.endsWith("00")) tags.push({ tag: "ending", digits: last4 });
  const run = straightRun(s);
  if (run) tags.push({ tag: "sequence", digits: run });
  if (last4[0] === last4[2] && last4[1] === last4[3] && last4[0] !== last4[1]) tags.push({ tag: "pair", digits: last4 });
  if (last4[0] === last4[3] && last4[1] === last4[2] && last4[0] !== last4[1]) tags.push({ tag: "mirror", digits: last4 });
  return tags;
}

export function memorableScore(e164: string): number {
  const s = seven(e164);
  if (!s) return 0;
  const last4 = s.slice(3);
  let score = 0;
  // The same digit three or more times in a row: 777, 0000.
  for (const m of s.matchAll(/(\d)\1{2,}/g)) score += m[0].length >= 4 ? 8 : 4;
  // Round endings: 7000, 3500.
  if (s.endsWith("000")) score += 6;
  else if (s.endsWith("00")) score += 3;
  // A straight run: 1234 at the end counts most, anywhere else a little less.
  if (isStraightRun(last4)) score += 5;
  else if (straightRun(s)) score += 3;
  // A repeated pair at the end: 4545.
  if (last4[0] === last4[2] && last4[1] === last4[3] && last4[0] !== last4[1]) score += 3;
  // A mirror at the end: 1221.
  if (last4[0] === last4[3] && last4[1] === last4[2] && last4[0] !== last4[1]) score += 2;
  // The last four repeat the three before them in part: 555-5xxx, 200-2000.
  if (s.slice(0, 3) === last4.slice(0, 3)) score += 2;
  // Few different digits overall.
  const distinct = new Set(s).size;
  if (distinct <= 2) score += 4;
  else if (distinct === 3) score += 2;
  return score;
}

// Whether a number is the kind asked for. "ending" covers round endings (00, 000) and the easy
// four-digit endings (4545, 1221, 1234).
export function matchesPattern(e164: string, kind: PatternKind): boolean {
  const tags = memorableTags(e164).map((t) => t.tag);
  if (kind === "repeat") return tags.includes("repeat");
  if (kind === "sequence") return tags.includes("sequence");
  const s = seven(e164);
  return tags.includes("ending") || tags.includes("pair") || tags.includes("mirror") || (!!s && isStraightRun(s.slice(3)));
}

// Whether the seven digits after the area code contain these digits.
export function containsDigits(e164: string, digits: string): boolean {
  const s = seven(e164);
  return !!s && !!digits && s.includes(digits);
}

// Easiest to remember first; numbers that score the same keep a stable order.
export function byMemorable<T extends { e164: string }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => memorableScore(b.e164) - memorableScore(a.e164) || a.e164.localeCompare(b.e164));
}
