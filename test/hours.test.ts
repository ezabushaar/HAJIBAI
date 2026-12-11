import { describe, expect, it } from "vitest";
import { callsByHour, smoothPath } from "../apps/dashboard/lib/core/analytics.js";

describe("callsByHour", () => {
  it("counts calls by the business's local hour", () => {
    const rows = [
      { started_at: "2026-12-11T14:10:00Z", duration_seconds: 60 }, // 9 AM in Indianapolis
      { started_at: "2026-12-11T14:50:00Z", duration_seconds: 60 },
      { started_at: "2026-12-11T22:00:00Z", duration_seconds: 60 }, // 5 PM
    ];
    const hours = callsByHour(rows, "America/Indiana/Indianapolis");
    expect(hours).toHaveLength(24);
    expect(hours[9]).toBe(2);
    expect(hours[17]).toBe(1);
    expect(hours.reduce((a, b) => a + b, 0)).toBe(3);
  });

  it("falls back to UTC for an unknown time zone", () => {
    expect(callsByHour([{ started_at: "2026-12-11T03:00:00Z", duration_seconds: 5 }], "Nowhere/Here")[3]).toBe(1);
  });
});

describe("smoothPath", () => {
  it("starts at the first point and passes through the last", () => {
    const d = smoothPath([[0, 10], [5, 0], [10, 10]]);
    expect(d.startsWith("M0.0,10.0")).toBe(true);
    expect(d.endsWith("10.0,10.0")).toBe(true);
    expect(smoothPath([])).toBe("");
  });
});

import { plausibleCallback } from "../apps/dashboard/lib/core/phone.js";

describe("plausibleCallback", () => {
  it("accepts ordinary US numbers", () => {
    expect(plausibleCallback("3133352491")).toBe(true);
    expect(plausibleCallback("13133352491")).toBe(true);
    expect(plausibleCallback("(313) 335-2491")).toBe(true);
    expect(plausibleCallback("+13133352491")).toBe(true);
  });
  it("flags a number with a digit too many or too few", () => {
    expect(plausibleCallback("31333352491")).toBe(false);
    expect(plausibleCallback("313335249")).toBe(false);
    expect(plausibleCallback("")).toBe(false);
    expect(plausibleCallback(null)).toBe(false);
  });
});
