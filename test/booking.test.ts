import { describe, expect, it } from "vitest";
import { freeSlots, openSpans, pickSpread, weekdayOf, zonedToUtc } from "../apps/dashboard/lib/core/booking";
import { authorizeUrl, busyTimes, createEvent, exchangeCode } from "../apps/dashboard/lib/core/calendar";

const TZ = "America/Chicago";
const MON = "2027-01-04"; // a Monday
const win = [{ weekday: 0, opens: "09:00:00", closes: "12:00:00" }];
const rules = { minutes: 60, bufferMinutes: 0, noticeHours: 0, daysAhead: 30 };
const now = Date.parse("2027-01-01T12:00:00Z");

describe("booking slots", () => {
  it("knows weekdays and time zones", () => {
    expect(weekdayOf(MON)).toBe(0);
    expect(new Date(zonedToUtc(MON, "09:00", TZ)).toISOString()).toBe("2027-01-04T15:00:00.000Z");
    expect(new Date(zonedToUtc("2027-07-05", "09:00", TZ)).toISOString()).toBe("2027-07-05T14:00:00.000Z");
  });
  it("offers half-hour starts that fit", () => {
    const s = freeSlots({ day: MON, tz: TZ, now, windows: win, exception: null, busy: [], rules });
    expect(s.map((t) => new Date(t).toISOString().slice(11, 16))).toEqual(["15:00", "15:30", "16:00", "16:30", "17:00"]);
  });
  it("skips busy times with the buffer", () => {
    const busy = [{ start: Date.parse("2027-01-04T16:00:00Z"), end: Date.parse("2027-01-04T16:30:00Z") }];
    const s = freeSlots({ day: MON, tz: TZ, now, windows: win, exception: null, busy, rules: { ...rules, bufferMinutes: 15 } });
    expect(s.map((t) => new Date(t).toISOString().slice(11, 16))).toEqual(["17:00"]);
  });
  it("respects closures, notice and the booking window", () => {
    expect(freeSlots({ day: MON, tz: TZ, now, windows: win, exception: { closed: true, opens: null, closes: null }, busy: [], rules })).toEqual([]);
    expect(openSpans(MON, win, { closed: false, opens: "10:00", closes: "11:00" })).toEqual([["10:00", "11:00"]]);
    const late = Date.parse("2027-01-04T16:10:00Z");
    expect(freeSlots({ day: MON, tz: TZ, now: late, windows: win, exception: null, busy: [], rules: { ...rules, noticeHours: 0 } }).length).toBe(2);
    expect(freeSlots({ day: "2027-03-01", tz: TZ, now, windows: [{ weekday: 0, opens: "09:00", closes: "12:00" }], exception: null, busy: [], rules })).toEqual([]);
  });
  it("spreads a long list", () => {
    expect(pickSpread([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3)).toEqual([1, 6, 10]);
  });
});

type Call = { url: string; method?: string; body?: string };
const fake = (replies: unknown[]) => {
  const calls: Call[] = [];
  const f = async (url: string, init?: { method?: string; body?: string }) => {
    calls.push({ url, method: init?.method, body: init?.body });
    return new Response(JSON.stringify(replies.shift() ?? {}), { status: 200 });
  };
  return { f: f as never, calls };
};

describe("calendar providers", () => {
  it("asks Google for offline calendar access", () => {
    const u = new URL(authorizeUrl("google", { clientId: "id", clientSecret: "s" }, "https://hajib.ai/cb", "st"));
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("scope")).toContain("calendar.events");
  });
  it("exchanges a code and reads the email", async () => {
    const { f } = fake([{ refresh_token: "r", access_token: "a" }, { email: "owner@example.com" }]);
    expect(await exchangeCode("google", { clientId: "id", clientSecret: "s" }, f, "code", "https://hajib.ai/cb")).toEqual({ refreshToken: "r", email: "owner@example.com" });
  });
  it("reads busy times from Outlook, skipping free events", async () => {
    const { f } = fake([
      {
        value: [
          { start: { dateTime: "2027-01-04T15:00:00.0000000" }, end: { dateTime: "2027-01-04T16:00:00.0000000" }, showAs: "busy" },
          { start: { dateTime: "2027-01-04T17:00:00.0000000" }, end: { dateTime: "2027-01-04T18:00:00.0000000" }, showAs: "free" },
        ],
      },
    ]);
    const b = await busyTimes("microsoft", f, "a", "primary", 0, 1);
    expect(b).toEqual([{ start: Date.parse("2027-01-04T15:00:00Z"), end: Date.parse("2027-01-04T16:00:00Z") }]);
  });
  it("creates a Google event", async () => {
    const { f, calls } = fake([{ id: "ev1" }]);
    const id = await createEvent("google", f, "a", "primary", { title: "Consultation: Sam", details: "x", start: 0, end: 60000 });
    expect(id).toBe("ev1");
    expect(calls[0].url).toContain("/calendars/primary/events");
  });
});
