import { describe, expect, it } from "vitest";
import { noticeEmail, noticesFor } from "../apps/dashboard/lib/core/account-notices.js";

const DAY = 86_400_000;
const now = Date.parse("2026-12-13T12:00:00Z");
const trial = (days: number) => ({ plan: "trial" as const, status: "none", trial_ends_at: new Date(now + days * DAY).toISOString(), trial_call_limit: 50 });

describe("account notices", () => {
  it("warns 3 days before a trial ends, and once it has ended", () => {
    expect(noticesFor(trial(10), 0, null, now)).toEqual([]);
    expect(noticesFor(trial(2), 0, null, now).map((n) => n.kind)).toEqual(["trial_ending"]);
    expect(noticesFor(trial(-1), 0, null, now).map((n) => n.kind)).toEqual(["trial_ended"]);
    expect(noticesFor(trial(10), 50, null, now).map((n) => n.kind)).toEqual(["trial_ended"]);
  });
  it("warns at 80% and 100% of a paid plan's minutes, keyed by period", () => {
    const paid = { plan: "growth" as const, status: "active" };
    const usage = (state: string) => ({ state, period_start: "2026-12-01T00:00:00Z", used_seconds: 15000, allowance_minutes: 300 });
    expect(noticesFor(paid, 0, usage("ok"), now)).toEqual([]);
    expect(noticesFor(paid, 0, usage("warning"), now)).toEqual([{ kind: "minutes_80", key: "2026-12-01T00:00:00Z" }]);
    expect(noticesFor(paid, 0, usage("over"), now)).toEqual([{ kind: "minutes_100", key: "2026-12-01T00:00:00Z" }]);
  });
  it("writes a plain email with the billing link", () => {
    const m = noticeEmail("trial_ended", { orgName: "Bayt Grill", daysLeft: 0, site: "https://hajib.ai", usedMinutes: 0, allowance: null });
    expect(m.subject).toBe("Your HAJIB.AI free trial has ended");
    expect(m.text).toContain("https://hajib.ai/dashboard/billing");
    expect(m.text).not.toMatch(/—/);
  });
});
