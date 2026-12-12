import { describe, expect, it } from "vitest";
import { dollars, isPlanKey, planOf, PLANS } from "../apps/dashboard/lib/core/plans.js";

describe("plans", () => {
  it("has the three plans the owner set, cheapest first", () => {
    expect(PLANS.map((p) => [p.key, p.priceCents, p.minutes])).toEqual([
      ["starter", 4900, 100],
      ["growth", 9900, 300],
      ["pro", 19900, 600],
    ]);
  });
  it("finds a plan by key and rejects anything else", () => {
    expect(planOf("growth")?.minutes).toBe(300);
    expect(planOf("standard")).toBeNull();
    expect(isPlanKey("pro")).toBe(true);
    expect(isPlanKey("free")).toBe(false);
  });
  it("formats prices", () => {
    expect(dollars(4900)).toBe("$49");
    expect(dollars(4950)).toBe("$49.50");
  });
});
