// How the admin status page describes when something last worked. Pure.

export type BeatState = "ok" | "failing" | "never";

export function beatState(okAt: string | null, failAt: string | null): BeatState {
  if (!okAt && !failAt) return "never";
  if (failAt && (!okAt || Date.parse(failAt) > Date.parse(okAt))) return "failing";
  return "ok";
}

export function ago(iso: string | null, now: number = Date.now()): string {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 90) return "just now";
  const m = Math.round(s / 60);
  if (m < 90) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} hours ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "1 day ago" : `${d} days ago`;
}
