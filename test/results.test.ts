import { describe, expect, it } from "vitest";
import { callOutcomes, share } from "../apps/dashboard/lib/core/results.js";

describe("callOutcomes", () => {
  const calls = [
    { id: "a", duration_seconds: 90 },
    { id: "b", duration_seconds: 120 },
    { id: "c", duration_seconds: 60 },
    { id: "d", duration_seconds: 5 },
    { id: "e", duration_seconds: null },
  ];

  it("puts each call in one bucket: connected, then message, then hang-up, else handled", () => {
    const out = callOutcomes(calls, ["b"], ["b", "c"]);
    expect(out).toEqual({ total: 5, handled: 2, connected: 1, messages: 1, hungUp: 1 });
    expect(out.handled + out.connected + out.messages + out.hungUp).toBe(out.total);
  });

  it("ignores ids that are not calls in the period", () => {
    expect(callOutcomes(calls, ["zzz"], []).connected).toBe(0);
  });

  it("works with no calls", () => {
    expect(callOutcomes([], [], [])).toEqual({ total: 0, handled: 0, connected: 0, messages: 0, hungUp: 0 });
    expect(share(3, 0)).toBe(0);
    expect(share(1, 3)).toBe(33);
  });
});
