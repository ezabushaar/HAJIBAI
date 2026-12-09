// Holidays an owner can add as closures in one tap. Dates are worked out here, never typed in:
// US federal holidays by their fixed rules, Islamic holidays from the Umm al-Qura calendar built
// into the browser and server (Intl). Islamic dates are marked as estimates, because many
// communities follow a local moon sighting that can move them by a day.

export type Holiday = { key: string; name: string; date: string; estimated: boolean };

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);

/** The nth weekday (0 = Sunday) of a month. n = -1 means the last one. */
function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  if (n > 0) {
    const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    return iso(year, month, 1 + ((weekday - first + 7) % 7) + (n - 1) * 7);
  }
  const lastDay = new Date(Date.UTC(year, month, 0));
  const back = (lastDay.getUTCDay() - weekday + 7) % 7;
  return iso(year, month, lastDay.getUTCDate() - back);
}

/** US federal holidays on their actual dates (not the weekday a weekend holiday is observed on). */
export function usFederalHolidays(year: number): Holiday[] {
  const list: [string, string, string][] = [
    ["new_year", "New Year's Day", iso(year, 1, 1)],
    ["mlk", "Martin Luther King Jr. Day", nthWeekday(year, 1, 1, 3)],
    ["presidents", "Presidents' Day", nthWeekday(year, 2, 1, 3)],
    ["memorial", "Memorial Day", nthWeekday(year, 5, 1, -1)],
    ["juneteenth", "Juneteenth", iso(year, 6, 19)],
    ["independence", "Independence Day", iso(year, 7, 4)],
    ["labor", "Labor Day", nthWeekday(year, 9, 1, 1)],
    ["columbus", "Columbus Day", nthWeekday(year, 10, 1, 2)],
    ["veterans", "Veterans Day", iso(year, 11, 11)],
    ["thanksgiving", "Thanksgiving Day", nthWeekday(year, 11, 4, 4)],
    ["christmas", "Christmas Day", iso(year, 12, 25)],
  ];
  return list.map(([key, name, date]) => ({ key: `us:${key}:${year}`, name, date, estimated: false }));
}

const ISLAMIC: { key: string; name: string; month: number; day: number }[] = [
  { key: "eid_fitr", name: "Eid al-Fitr", month: 10, day: 1 },
  { key: "arafah", name: "Day of Arafah", month: 12, day: 9 },
  { key: "eid_adha", name: "Eid al-Adha", month: 12, day: 10 },
  { key: "hijri_new_year", name: "Islamic New Year", month: 1, day: 1 },
];

/** Islamic holidays falling in a Gregorian year, by the Umm al-Qura calendar. Estimates. */
export function islamicHolidays(year: number): Holiday[] {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", timeZone: "UTC" });
  } catch {
    return [];
  }
  const out: Holiday[] = [];
  for (let t = Date.UTC(year, 0, 1); new Date(t).getUTCFullYear() === year; t += 864e5) {
    const parts = Object.fromEntries(format.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
    const match = ISLAMIC.find((h) => Number(parts.month) === h.month && Number(parts.day) === h.day);
    if (match) out.push({ key: `islamic:${match.key}:${year}`, name: match.name, date: new Date(t).toISOString().slice(0, 10), estimated: true });
  }
  return out;
}

/** Holidays from today on, this year and next, earliest first. */
export function upcomingHolidays(today: string): Holiday[] {
  const year = Number(today.slice(0, 4));
  return [year, year + 1]
    .flatMap((y) => [...usFederalHolidays(y), ...islamicHolidays(y)])
    .filter((h) => h.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

/** The holiday a form key names, worked out again on the server. Unknown keys give null. */
export function holidayByKey(key: string): Holiday | null {
  const m = /^(us|islamic):[a-z_]+:(\d{4})$/.exec(key);
  if (!m) return null;
  const year = Number(m[2]);
  if (year < 2000 || year > 2100) return null;
  const list = m[1] === "us" ? usFederalHolidays(year) : islamicHolidays(year);
  return list.find((h) => h.key === key) ?? null;
}
