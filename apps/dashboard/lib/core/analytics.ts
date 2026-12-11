// Call numbers for the overview page. Pure: the rows are passed in.

export type CallRow = { started_at: string; duration_seconds: number | null };
export type Period = "24h" | "7d" | "30d";

export const PERIODS: Array<[Period, string]> = [
  ["24h", "24 hours"],
  ["7d", "7 days"],
  ["30d", "30 days"],
];

const HOURS: Record<Period, number> = { "24h": 24, "7d": 24 * 7, "30d": 24 * 30 };
// A call this short is a hang-up: the caller left before the receptionist could help.
export const HANG_UP_SECONDS = 15;

export function parsePeriod(value: string | undefined): Period {
  return value === "24h" || value === "30d" ? value : "7d";
}

export function periodStart(period: Period, now: number = Date.now()): string {
  return new Date(now - HOURS[period] * 3_600_000).toISOString();
}

export type CallStats = {
  total: number;
  answered: number;
  hangUps: number;
  minutes: number;
  avgSeconds: number;
};

export function callStats(rows: CallRow[]): CallStats {
  let answered = 0;
  let hangUps = 0;
  let seconds = 0;
  let timed = 0;
  for (const r of rows) {
    const s = r.duration_seconds;
    if (s == null) continue; // still running, or the end was never recorded
    timed += 1;
    seconds += s;
    if (s < HANG_UP_SECONDS) hangUps += 1;
    else answered += 1;
  }
  return {
    total: rows.length,
    answered,
    hangUps,
    minutes: Math.ceil(seconds / 60),
    avgSeconds: timed ? Math.round(seconds / timed) : 0,
  };
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export type Bucket = { start: string; label: string; count: number };

// Calls per slot for the overview chart: hours for the last day, days for a week or a month.
// Slots are rolling windows that end now, so the last bar is always the current hour or day.
export function callBuckets(rows: CallRow[], period: Period, now: number = Date.now(), timeZone = "UTC", locale = "en-US"): Bucket[] {
  const hourly = period === "24h";
  const size = (hourly ? 1 : 24) * 3_600_000;
  const n = hourly ? 24 : period === "7d" ? 7 : 30;
  const first = now - n * size;
  const buckets: Bucket[] = Array.from({ length: n }, (_, i) => {
    const start = new Date(first + i * size);
    const fmt: Intl.DateTimeFormatOptions = hourly
      ? { hour: "numeric", timeZone }
      : period === "7d"
        ? { weekday: "short", timeZone }
        : { month: "short", day: "numeric", timeZone };
    // The label names the slot by its end, which is the hour or day most of it falls in.
    const end = new Date(first + (i + 1) * size - 1);
    return { start: start.toISOString(), label: safeFormat(end, fmt, locale), count: 0 };
  });
  for (const r of rows) {
    const t = Date.parse(r.started_at);
    if (!Number.isFinite(t) || t < first || t > now) continue;
    const i = Math.min(n - 1, Math.floor((t - first) / size));
    buckets[i].count++;
  }
  return buckets;
}

function safeFormat(d: Date, fmt: Intl.DateTimeFormatOptions, locale: string): string {
  try {
    return d.toLocaleString(locale, fmt);
  } catch {
    return d.toLocaleString(locale, { ...fmt, timeZone: "UTC" });
  }
}

/** Calls per hour of the day (0 to 23) in the business's own time zone, for the "Calls by hour" chart. */
export function callsByHour(rows: CallRow[], timeZone = "UTC"): number[] {
  const out = Array.from({ length: 24 }, () => 0);
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone });
  } catch {
    fmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "UTC" });
  }
  for (const r of rows) {
    const hour = Number(fmt.format(new Date(r.started_at))) % 24;
    if (Number.isFinite(hour)) out[hour] += 1;
  }
  return out;
}

/** A smooth SVG path through the points, for line and area charts. Points are [x, y]. */
export function smoothPath(points: Array<[number, number]>): string {
  if (!points.length) return "";
  let d = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx.toFixed(1)},${y0.toFixed(1)} ${mx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return d;
}
