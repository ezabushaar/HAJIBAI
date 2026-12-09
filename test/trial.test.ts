import { describe, expect, it } from "vitest";
import { canBuyNumber, canTakeCalls, needsCheckout, trialStatus } from "../apps/dashboard/lib/core/billing.js";

const now = Date.parse("2026-12-08T12:00:00Z");
const trial = (days: number, limit = 50, status = "none") => ({
  plan: "trial" as const,
  status,
  trial_ends_at: new Date(now + days * 86_400_000).toISOString(),
  trial_call_limit: limit,
});

describe("free trial", () => {
  it("counts days and calls left", () => {
    const t = trialStatus(trial(13.5), 12, now);
    expect(t).toMatchObject({ onTrial: true, active: true, daysLeft: 14, callsUsed: 12, callLimit: 50, callsLeft: 38 });
  });

  it("answers calls and allows one number while the trial lasts", () => {
    expect(canTakeCalls(trial(5), 10, now)).toBe(true);
    expect(canBuyNumber(trial(5), now)).toBe(true);
    expect(needsCheckout(trial(5), 10, now)).toBe(false);
  });

  it("stops when the days run out", () => {
    const t = trialStatus(trial(-1), 0, now);
    expect(t.active).toBe(false);
    expect(t.daysLeft).toBe(0);
    expect(canTakeCalls(trial(-1), 0, now)).toBe(false);
    expect(canBuyNumber(trial(-1), now)).toBe(false);
    expect(needsCheckout(trial(-1), 0, now)).toBe(true);
  });

  it("stops when the calls run out, even with days left", () => {
    expect(trialStatus(trial(10, 50), 50, now)).toMatchObject({ active: false, callsLeft: 0 });
    expect(canTakeCalls(trial(10, 50), 50, now)).toBe(false);
    expect(needsCheckout(trial(10, 50), 51, now)).toBe(true);
  });

  it("a paying customer is never on trial, whatever the plan says", () => {
    const paid = trial(-30, 50, "active");
    expect(trialStatus(paid, 500, now).onTrial).toBe(false);
    expect(canTakeCalls(paid, 500, now)).toBe(true);
    expect(canBuyNumber(paid, now)).toBe(true);
    expect(needsCheckout(paid, 500, now)).toBe(false);
  });

  it("a trial with no end date is not usable", () => {
    expect(canTakeCalls({ plan: "trial", status: "none", trial_ends_at: null, trial_call_limit: 50 }, 0, now)).toBe(false);
  });

  it("pilot organizations are untouched", () => {
    expect(canTakeCalls({ plan: "pilot", status: "none" }, 9999, now)).toBe(true);
    expect(trialStatus({ plan: "pilot", status: "none" }, 0, now).onTrial).toBe(false);
  });
});
