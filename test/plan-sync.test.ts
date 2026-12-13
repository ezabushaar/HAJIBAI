import { describe, expect, it } from "vitest";
import { subscriptionPatch } from "../apps/dashboard/lib/core/billing.js";

const base = { id: "sub_1", status: "active", cancel_at_period_end: false, customer: "cus_1" };

describe("plan from the Stripe subscription", () => {
  it("reads the plan from the price lookup key, so a portal switch is seen", () => {
    const sub = { ...base, metadata: { plan: "starter" }, items: { data: [{ current_period_end: 1_900_000_000, price: { lookup_key: "hajib_pro_monthly" } }] } };
    expect(subscriptionPatch(sub).plan).toBe("pro");
  });
  it("falls back to the checkout metadata, then to nothing", () => {
    expect(subscriptionPatch({ ...base, metadata: { plan: "growth" } }).plan).toBe("growth");
    expect(subscriptionPatch({ ...base, metadata: {} }).plan).toBeUndefined();
  });
});
