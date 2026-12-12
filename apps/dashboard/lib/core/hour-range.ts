// Keeps an hour range inside [min, max] with the start before the end: swaps a reversed range and
// widens an empty one by an hour.
export function fixRange(from: number, until: number, min: number, max: number): [number, number] {
  let a = Math.min(Math.max(from, min), max);
  let b = Math.min(Math.max(until, min), max);
  if (a > b) [a, b] = [b, a];
  if (a === b) {
    if (b < max) b += 1;
    else a -= 1;
  }
  return [a, b];
}
