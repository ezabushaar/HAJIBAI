import { describe, expect, it } from "vitest";
import { callStats, clock, parsePeriod, periodStart } from "../apps/dashboard/lib/core/analytics.js";

const at = "2026-12-08T20:00:00Z";

describe("call numbers", () => {
  it("splits answered calls from hang-ups and averages only finished calls", () => {
    const s = callStats([
      { started_at: at, duration_seconds: 115 },
      { started_at: at, duration_seconds: 5 },
      { started_at: at, duration_seconds: 40 },
      { started_at: at, duration_seconds: null },
    ]);
    expect(s).toEqual({ total: 4, answered: 2, hangUps: 1, minutes: 3, avgSeconds: 53 });
  });

  it("is all zero with no calls", () => {
    expect(callStats([])).toEqual({ total: 0, answered: 0, hangUps: 0, minutes: 0, avgSeconds: 0 });
  });

  it("writes durations as minutes and seconds", () => {
    expect(clock(35)).toBe("00:35");
    expect(clock(115)).toBe("01:55");
    expect(clock(-3)).toBe("00:00");
  });

  it("accepts only known periods, 7 days by default", () => {
    expect(parsePeriod("24h")).toBe("24h");
    expect(parsePeriod("30d")).toBe("30d");
    expect(parsePeriod("1y")).toBe("7d");
    expect(parsePeriod(undefined)).toBe("7d");
    expect(periodStart("24h", Date.parse(at))).toBe("2026-12-07T20:00:00.000Z");
  });
});
