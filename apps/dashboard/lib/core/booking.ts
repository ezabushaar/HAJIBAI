// Appointment slots: the free times on one day, from the business's hours, the calendar's busy
// times and the booking rules. Pure, so it is tested without a calendar.

export type Window = { weekday: number; opens: string; closes: string }; // weekday 0 = Monday, as stored
export type DayException = { closed: boolean; opens: string | null; closes: string | null };
export type Busy = { start: number; end: number }; // epoch ms
export type Rules = { minutes: number; bufferMinutes: number; noticeHours: number; daysAhead: number; stepMinutes?: number };

// The UTC instant of a wall-clock time in a time zone (handles daylight saving changes).
export function zonedToUtc(day: string, time: string, tz: string): number {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const offset = (at: number) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date(at));
    const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute")) - at;
  };
  const first = guess - offset(guess);
  return guess - offset(first);
}

// Monday = 0, as hours_windows stores it.
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function localLabel(at: number, tz: string, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, { timeZone: tz, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at));
}

export function todayIn(tz: string, now: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// The open spans of a day: the exception wins over the weekly hours.
export function openSpans(day: string, windows: Window[], exception: DayException | null): Array<[string, string]> {
  if (exception) {
    if (exception.closed || !exception.opens || !exception.closes) return [];
    return [[exception.opens, exception.closes]];
  }
  const wd = weekdayOf(day);
  return windows
    .filter((w) => w.weekday === wd)
    .map((w) => [w.opens, w.closes] as [string, string])
    .sort((a, b) => a[0].localeCompare(b[0]));
}

// Free start times on one day. A slot needs its full length plus the buffer clear of every busy
// time, must start after the notice period, and the day must be within the booking window.
export function freeSlots(opts: {
  day: string;
  tz: string;
  now: number;
  windows: Window[];
  exception: DayException | null;
  busy: Busy[];
  rules: Rules;
}): number[] {
  const { day, tz, now, windows, exception, busy, rules } = opts;
  const today = todayIn(tz, now);
  if (day < today || day > addDays(today, rules.daysAhead)) return [];
  const step = (rules.stepMinutes ?? 30) * 60_000;
  const length = rules.minutes * 60_000;
  const buffer = rules.bufferMinutes * 60_000;
  const earliest = now + rules.noticeHours * 3_600_000;
  const out: number[] = [];
  for (const [opens, closes] of openSpans(day, windows, exception)) {
    const from = zonedToUtc(day, opens, tz);
    const to = zonedToUtc(day, closes, tz);
    for (let start = from; start + length <= to; start += step) {
      if (start < earliest) continue;
      const end = start + length;
      const clash = busy.some((b) => b.start < end + buffer && b.end > start - buffer);
      if (!clash) out.push(start);
    }
  }
  return out;
}

// A spoken-friendly short list: up to `max` times spread across the day.
export function pickSpread(slots: number[], max = 6): number[] {
  if (slots.length <= max) return slots;
  const out: number[] = [];
  for (let i = 0; i < max; i++) out.push(slots[Math.round((i * (slots.length - 1)) / (max - 1))]);
  return [...new Set(out)];
}
