import { describe, expect, it } from "vitest";
import { callBuckets, callStats, clock, parsePeriod, periodStart } from "../apps/dashboard/lib/core/analytics.js";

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

describe("callBuckets", () => {
  const now = Date.parse("2026-12-08T12:00:00Z");
  it("makes 7 daily slots and counts calls into them", () => {
    const rows = [
      { started_at: "2026-12-08T11:00:00Z", duration_seconds: 30 },
      { started_at: "2026-12-08T09:00:00Z", duration_seconds: 30 },
      { started_at: "2026-12-02T13:00:00Z", duration_seconds: 30 },
      { started_at: "2026-11-20T13:00:00Z", duration_seconds: 30 },
    ];
    const b = callBuckets(rows, "7d", now);
    expect(b).toHaveLength(7);
    expect(b[6]!.count).toBe(2);
    expect(b[1]!.count).toBe(1);
    expect(b.reduce((s, x) => s + x.count, 0)).toBe(3);
  });
  it("uses hours for a day and days for a month", () => {
    expect(callBuckets([], "24h", now)).toHaveLength(24);
    expect(callBuckets([], "30d", now)).toHaveLength(30);
  });
  it("survives an unknown time zone", () => {
    expect(callBuckets([], "7d", now, "Not/AZone")[0]!.label).toBeTruthy();
  });
});
