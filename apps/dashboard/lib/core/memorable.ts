// How easy a phone number is to remember, so the easiest ones are shown first when a business picks
// a number. Only the seven digits after the area code count. Higher is easier; 0 is an ordinary
// number. Pure, so it can be tested without the network.

function isStraightRun(digits: string): boolean {
  const n = [...digits].map(Number);
  const up = n.every((d, i) => i === 0 || d === n[i - 1]! + 1);
  const down = n.every((d, i) => i === 0 || d === n[i - 1]! - 1);
  return up || down;
}

export function memorableScore(e164: string): number {
  const all = e164.replace(/\D/g, "");
  if (all.length < 10) return 0;
  const seven = all.slice(-7);
  const last4 = seven.slice(3);
  let score = 0;
  // The same digit three or more times in a row: 777, 0000.
  for (const m of seven.matchAll(/(\d)\1{2,}/g)) score += m[0].length >= 4 ? 8 : 4;
  // Round endings: 7000, 3500.
  if (seven.endsWith("000")) score += 6;
  else if (seven.endsWith("00")) score += 3;
  // A straight run at the end: 1234, 9876.
  if (isStraightRun(last4)) score += 5;
  // A repeated pair at the end: 4545.
  if (last4[0] === last4[2] && last4[1] === last4[3] && last4[0] !== last4[1]) score += 3;
  // A mirror at the end: 1221.
  if (last4[0] === last4[3] && last4[1] === last4[2] && last4[0] !== last4[1]) score += 2;
  // The last four repeat the three before them in part: 555-5xxx, 200-2000.
  if (seven.slice(0, 3) === last4.slice(0, 3)) score += 2;
  // Few different digits overall.
  const distinct = new Set(seven).size;
  if (distinct <= 2) score += 4;
  else if (distinct === 3) score += 2;
  return score;
}

// Easiest to remember first; numbers that score the same keep a stable order.
export function byMemorable<T extends { e164: string }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => memorableScore(b.e164) - memorableScore(a.e164) || a.e164.localeCompare(b.e164));
}
