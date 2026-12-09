import { describe, expect, it } from "vitest";
import {
  checkPlanMinutesAction,
  checkUsageAction,
  usageNotice,
  usageView,
  type UsageRow,
} from "../apps/dashboard/lib/core/usage.js";

const row = (over: Partial<UsageRow> = {}): UsageRow => ({
  period_start: "2026-11-20T00:00:00Z",
  period_end: "2026-12-20T00:00:00Z",
  used_seconds: "0",
  unfinished_calls: 0,
  allowance_minutes: 100,
  allowance_source: "plan",
  at_limit: "limited",
  state: "ok",
  ...over,
});

describe("usage view", () => {
  it("rounds used minutes up and gives the share of the allowance", () => {
    const v = usageView(row({ used_seconds: "4801", state: "warning" }))!;
    expect(v).toMatchObject({ usedMinutes: 81, allowanceMinutes: 100, percent: 80, state: "warning", minutesLeft: 19 });
  });

  it("caps the bar at 100 but keeps the real share", () => {
    const v = usageView(row({ used_seconds: 7200, state: "over" }))!;
    expect(v.percent).toBe(120);
    expect(v.bar).toBe(100);
    expect(v.minutesLeft).toBe(0);
  });

  it("has no share when no allowance is set", () => {
    const v = usageView(row({ allowance_minutes: null, allowance_source: "none", state: "no_cap", used_seconds: 600 }))!;
    expect(v).toMatchObject({ usedMinutes: 10, allowanceMinutes: null, percent: null, minutesLeft: null, state: "no_cap" });
  });

  it("is null when there is no row, and reads unknown states as no cap", () => {
    expect(usageView(null)).toBeNull();
    expect(usageView(row({ state: "weird" as never }))!.state).toBe("no_cap");
  });
});

describe("usage notice for the owner", () => {
  it("says nothing below 80% or without a cap", () => {
    expect(usageNotice(usageView(row({ used_seconds: 60 })))).toBeNull();
    expect(usageNotice(usageView(row({ state: "no_cap", allowance_minutes: null })))).toBeNull();
    expect(usageNotice(null)).toBeNull();
  });

  it("warns at 80% and says what happens at the limit", () => {
    const n = usageNotice(usageView(row({ used_seconds: 4800, state: "warning" })))!;
    expect(n.tone).toBe("warn");
    expect(n.text).toMatch(/80 of your 100 included minutes/);
    expect(n.text).toMatch(/take a message/);
  });

  it("at 100% with the limited setting, says calls are still answered but limited", () => {
    const n = usageNotice(usageView(row({ used_seconds: 6000, state: "over" })))!;
    expect(n.tone).toBe("bad");
    expect(n.text).toMatch(/still answered/);
    expect(n.text).toMatch(/take a message/);
  });

  it("at 100% with the continue setting, says calls are answered as usual", () => {
    const n = usageNotice(usageView(row({ used_seconds: 6000, state: "over", at_limit: "continue" })))!;
    expect(n.text).toMatch(/as usual/);
  });

  it("never uses an em dash", () => {
    for (const r of [row({ state: "warning", used_seconds: 4800 }), row({ state: "over", used_seconds: 6000 })]) {
      expect(usageNotice(usageView(r))!.text).not.toMatch(/\u2014/);
    }
  });
});

describe("staff usage action input", () => {
  const base = { minutes: "500", at_limit: "limited", note: "busy week", confirm: "yes" };

  it("accepts a cap and a behavior", () => {
    expect(checkUsageAction(base)).toEqual({ ok: true, value: { minutes: 500, atLimit: "limited", note: "busy week" } });
  });

  it("an empty cap means back to the plan allowance", () => {
    expect(checkUsageAction({ ...base, minutes: "" })).toMatchObject({ ok: true, value: { minutes: null } });
  });

  it("refuses bad input", () => {
    expect(checkUsageAction({ ...base, confirm: null })).toEqual({ ok: false, error: "confirm" });
    expect(checkUsageAction({ ...base, note: "x" })).toEqual({ ok: false, error: "note" });
    for (const minutes of ["0", "-5", "1.5", "abc", "10000001"]) {
      expect(checkUsageAction({ ...base, minutes })).toEqual({ ok: false, error: "minutes" });
    }
    expect(checkUsageAction({ ...base, at_limit: "hang_up" })).toEqual({ ok: false, error: "input" });
  });

  it("plan allowances take a known plan and a number or empty", () => {
    expect(checkPlanMinutesAction({ plan: "standard", minutes: "1000", note: "owner set", confirm: "yes" })).toEqual({
      ok: true,
      value: { plan: "standard", minutes: 1000, note: "owner set" },
    });
    expect(checkPlanMinutesAction({ plan: "trial", minutes: "", note: "no cap", confirm: "yes" })).toMatchObject({ ok: true, value: { minutes: null } });
    expect(checkPlanMinutesAction({ plan: "gold", minutes: "10", note: "abc", confirm: "yes" })).toEqual({ ok: false, error: "input" });
  });
});
