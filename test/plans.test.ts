import { describe, expect, it } from "vitest";
import { dollars, isPlanKey, planOf, PLANS } from "../apps/dashboard/lib/core/plans.js";

describe("plans", () => {
  it("has the four plans the owner set, cheapest first, sold by the call", () => {
    expect(PLANS.map((p) => [p.key, p.priceCents, p.calls, p.minutes])).toEqual([
      ["lite", 1900, 40, 120],
      ["starter", 4900, 150, 450],
      ["growth", 9900, 350, 1050],
      ["pro", 19900, 800, 2400],
    ]);
    for (const p of PLANS) expect(p.minutes).toBe(p.calls * 3);
  });
  it("finds a plan by key and rejects anything else", () => {
    expect(planOf("growth")?.calls).toBe(350);
    expect(isPlanKey("lite")).toBe(true);
    expect(planOf("standard")).toBeNull();
    expect(isPlanKey("pro")).toBe(true);
    expect(isPlanKey("free")).toBe(false);
  });
  it("formats prices", () => {
    expect(dollars(4900)).toBe("$49");
    expect(dollars(4950)).toBe("$49.50");
  });
});
