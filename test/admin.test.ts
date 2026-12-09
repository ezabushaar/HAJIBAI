import { describe, expect, it } from "vitest";
import {
  actionErrorCode,
  checkAdminAction,
  dailyTotals,
  filterOrgs,
  kpis,
  mrr,
  money,
  parseOrgFilter,
  parseRange,
  segmentOf,
  type AdminOrgRow,
} from "../apps/dashboard/lib/core/admin.js";

const now = Date.parse("2026-12-09T12:00:00Z");
const day = 86_400_000;
let n = 0;
const row = (over: Partial<AdminOrgRow> = {}): AdminOrgRow => ({
  organization_id: `00000000-0000-0000-0000-${String(++n).padStart(12, "0")}`,
  name: `Org ${n}`,
  slug: `org-${n}`,
  org_status: "active",
  business_type: "other",
  created_at: new Date(now - 3 * day).toISOString(),
  plan: "trial",
  billing_status: "none",
  trial_ends_at: new Date(now + 5 * day).toISOString(),
  trial_call_limit: 50,
  stripe_subscription_id: null,
  cancel_at_period_end: false,
  current_period_end: null,
  calls_total: 0,
  calls_period: 0,
  seconds_period: 0,
  last_call_at: null,
  e164: null,
  published: false,
  ...over,
});

describe("segments", () => {
  it("a running trial is on trial", () => {
    expect(segmentOf(row(), now)).toBe("trial");
  });
  it("a trial past its date or out of calls has ended", () => {
    expect(segmentOf(row({ trial_ends_at: new Date(now - day).toISOString() }), now)).toBe("ended");
    expect(segmentOf(row({ calls_total: "50" }), now)).toBe("ended");
    expect(segmentOf(row({ trial_ends_at: null }), now)).toBe("ended");
  });
  it("a subscription in force is paying, whatever the plan says", () => {
    for (const s of ["active", "trialing", "past_due"]) {
      expect(segmentOf(row({ billing_status: s, trial_ends_at: new Date(now - 30 * day).toISOString() }), now)).toBe("paying");
      expect(segmentOf(row({ plan: "pilot", billing_status: s }), now)).toBe("paying");
    }
  });
  it("pilot is pilot, and a canceled or missing subscription has ended", () => {
    expect(segmentOf(row({ plan: "pilot" }), now)).toBe("pilot");
    expect(segmentOf(row({ plan: "standard", billing_status: "canceled" }), now)).toBe("ended");
    expect(segmentOf(row({ plan: null, billing_status: null }), now)).toBe("ended");
  });
});

describe("kpis", () => {
  it("counts segments, suspensions and trial-to-paid from real rows only", () => {
    const rows = [
      row(),
      row({ billing_status: "active" }),
      row({ billing_status: "active" }),
      row({ trial_ends_at: new Date(now - day).toISOString(), org_status: "disabled" }),
      row({ plan: "pilot" }),
      row({ plan: "standard", billing_status: "active" }), // paid before trials existed: not a trial conversion
    ];
    const k = kpis(rows, now);
    expect(k.total).toBe(6);
    expect(k.bySegment).toEqual({ trial: 1, paying: 3, pilot: 1, ended: 1 });
    expect(k.suspended).toBe(1);
    expect(k.conversion).toEqual({ converted: 2, finished: 3, rate: 2 / 3 });
  });
  it("gives no conversion rate before any trial has finished", () => {
    expect(kpis([row(), row({ plan: "pilot" })], now).conversion).toEqual({ converted: 0, finished: 0, rate: null });
    expect(kpis([], now).conversion.rate).toBeNull();
  });
});

describe("organization search and filters", () => {
  const a = row({ name: "Al Noor Clinic", slug: "al-noor-clinic-1a2b", e164: "+13175550100", published: true });
  const b = row({ name: "Masjid Omar", slug: "masjid-omar", plan: "pilot", org_status: "disabled" });
  const c = row({ name: "Corner Shop", billing_status: "active" });
  const all = [a, b, c];

  it("reads filters safely from the address bar", () => {
    expect(parseOrgFilter({})).toEqual({ q: "", segment: "all", state: "all", live: "all" });
    expect(parseOrgFilter({ q: ["  noor  ", "x"], segment: "pilot", state: "suspended", live: "live" })).toEqual({
      q: "noor", segment: "pilot", state: "suspended", live: "live",
    });
    expect(parseOrgFilter({ segment: "drop table", state: "x", live: "y" })).toMatchObject({ segment: "all", state: "all", live: "all" });
    expect(parseOrgFilter({ q: "x".repeat(500) }).q).toHaveLength(100);
  });

  it("searches name, slug, id and phone digits", () => {
    const f = (q: string) => filterOrgs(all, { q, segment: "all", state: "all", live: "all" }, now).map((r) => r.name);
    expect(f("noor")).toEqual(["Al Noor Clinic"]);
    expect(f("MASJID-OMAR")).toEqual(["Masjid Omar"]);
    expect(f(c.organization_id)).toEqual(["Corner Shop"]);
    expect(f("(317) 555")).toEqual(["Al Noor Clinic"]);
    expect(f("zzz")).toEqual([]);
    expect(f("")).toHaveLength(3);
  });

  it("filters by segment, suspension and live state", () => {
    const f = (o: Partial<Parameters<typeof filterOrgs>[1]>) =>
      filterOrgs(all, { q: "", segment: "all", state: "all", live: "all", ...o }, now).map((r) => r.name);
    expect(f({ segment: "paying" })).toEqual(["Corner Shop"]);
    expect(f({ segment: "pilot" })).toEqual(["Masjid Omar"]);
    expect(f({ state: "suspended" })).toEqual(["Masjid Omar"]);
    expect(f({ state: "active" })).toEqual(["Al Noor Clinic", "Corner Shop"]);
    expect(f({ live: "live" })).toEqual(["Al Noor Clinic"]);
    expect(f({ live: "draft", segment: "trial" })).toEqual([]);
  });
});

describe("daily totals", () => {
  it("adds up days and rounds minutes up from seconds", () => {
    const t = dailyTotals([
      { day: "2026-12-08", signups: 1, calls: 3, answered: 1, hang_ups: 1, unfinished: 1, seconds: "61" },
      { day: "2026-12-09", signups: 2, calls: 1, answered: 1, hang_ups: 0, unfinished: 0, seconds: 59 },
    ]);
    expect(t).toEqual({ signups: 3, calls: 4, answered: 2, hangUps: 1, unfinished: 1, minutes: 2 });
    expect(dailyTotals([])).toEqual({ signups: 0, calls: 0, answered: 0, hangUps: 0, unfinished: 0, minutes: 0 });
  });
  it("accepts only the offered ranges", () => {
    expect(parseRange("7")).toBe(7);
    expect(parseRange("90")).toBe(90);
    expect(parseRange("1000")).toBe(30);
    expect(parseRange(undefined)).toBe(30);
  });
});

describe("monthly recurring revenue", () => {
  const item = (unit_amount: number | null, interval = "month", quantity: number | null = 1, interval_count = 1, currency = "usd") => ({
    unit_amount, interval, quantity, interval_count, currency,
  });
  const mine = new Set(["sub_1", "sub_2", "sub_3", "sub_4", "sub_5"]);

  it("counts only this platform's live subscriptions, monthly, per currency", () => {
    const m = mrr(
      [
        { id: "sub_1", status: "active", items: [item(9900)] },
        { id: "sub_2", status: "past_due", items: [item(120000, "year")] },
        { id: "sub_3", status: "canceled", items: [item(9900)] },
        { id: "sub_other", status: "active", items: [item(50000)] },
        { id: "sub_4", status: "active", items: [item(5000, "month", 2), item(null)] },
        { id: "sub_5", status: "active", items: [item(3000, "month", 1, 1, "eur")] },
      ],
      mine,
    );
    expect(m.byCurrency).toEqual({ USD: 9900 + 10000 + 10000, EUR: 3000 });
    expect(m.subscriptions).toBe(4);
    expect(m.skippedItems).toBe(1);
  });

  it("is empty when there is nothing to count", () => {
    expect(mrr([], mine)).toEqual({ byCurrency: {}, subscriptions: 0, skippedItems: 0 });
  });

  it("formats money without inventing cents", () => {
    expect(money(9900, "USD")).toBe("$99");
    expect(money(9950, "USD")).toBe("$99.50");
  });
});

describe("staff action input", () => {
  const base = { note: "Asked by phone", confirm: "yes", org_name: "Masjid Omar" };

  it("needs the confirmation box and a reason", () => {
    expect(checkAdminAction({ ...base, kind: "extend_trial", days: "7", confirm: null })).toEqual({ ok: false, error: "confirm" });
    expect(checkAdminAction({ ...base, kind: "extend_trial", days: "7", note: " x " })).toEqual({ ok: false, error: "note" });
  });

  it("extends a trial by days, calls or both, within limits", () => {
    expect(checkAdminAction({ ...base, kind: "extend_trial", days: "7", extra_calls: "" })).toEqual({
      ok: true, value: { kind: "extend_trial", days: 7, extraCalls: 0, note: "Asked by phone" },
    });
    expect(checkAdminAction({ ...base, kind: "extend_trial", days: "", extra_calls: "25" })).toMatchObject({ ok: true });
    for (const [days, extra] of [["0", "0"], ["91", "0"], ["-1", "0"], ["7.5", "0"], ["1", "1001"], ["abc", ""]]) {
      expect(checkAdminAction({ ...base, kind: "extend_trial", days, extra_calls: extra })).toEqual({ ok: false, error: "extend" });
    }
  });

  it("switches between pilot and trial only", () => {
    expect(checkAdminAction({ ...base, kind: "set_plan", plan: "pilot" })).toMatchObject({ ok: true, value: { plan: "pilot", trialDays: 0 } });
    expect(checkAdminAction({ ...base, kind: "set_plan", plan: "trial", days: "14" })).toMatchObject({ ok: true, value: { plan: "trial", trialDays: 14 } });
    expect(checkAdminAction({ ...base, kind: "set_plan", plan: "trial", days: "0" })).toEqual({ ok: false, error: "trial_days" });
    expect(checkAdminAction({ ...base, kind: "set_plan", plan: "standard" })).toEqual({ ok: false, error: "input" });
  });

  it("every change to a paying customer needs the name typed out", () => {
    expect(checkAdminAction({ ...base, paying: true, kind: "extend_trial", days: "7" })).toEqual({ ok: false, error: "confirm_name_paying" });
    expect(checkAdminAction({ ...base, paying: true, kind: "set_status", status: "active", confirm_name: "Masjid" })).toEqual({ ok: false, error: "confirm_name_paying" });
    expect(checkAdminAction({ ...base, paying: true, kind: "extend_trial", days: "7", confirm_name: "Masjid Omar" })).toMatchObject({ ok: true });
    expect(checkAdminAction({ ...base, paying: false, kind: "extend_trial", days: "7" })).toMatchObject({ ok: true });
  });

  it("suspending needs the organization's name typed out, reactivating does not", () => {
    expect(checkAdminAction({ ...base, kind: "set_status", status: "disabled", confirm_name: "masjid" })).toEqual({ ok: false, error: "confirm_name" });
    expect(checkAdminAction({ ...base, kind: "set_status", status: "disabled", confirm_name: " Masjid Omar " })).toMatchObject({ ok: true });
    expect(checkAdminAction({ ...base, kind: "set_status", status: "active" })).toMatchObject({ ok: true, value: { status: "active" } });
    expect(checkAdminAction({ ...base, kind: "set_status", status: "deleted" })).toEqual({ ok: false, error: "input" });
    expect(checkAdminAction({ ...base, kind: "delete_everything" })).toEqual({ ok: false, error: "input" });
  });

  it("maps database errors to short codes", () => {
    expect(actionErrorCode("P0002")).toBe("not_found");
    expect(actionErrorCode("22023")).toBe("input");
    expect(actionErrorCode("55000")).toBe("state");
    expect(actionErrorCode(undefined)).toBe("failed");
  });
});
