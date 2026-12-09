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
