import { describe, expect, it } from "vitest";
import { monthKeys, revenueByMonth } from "../apps/dashboard/lib/core/admin.js";

const now = Date.parse("2026-03-15T12:00:00Z");
const at = (iso: string) => Date.parse(iso) / 1000;

describe("revenue by month", () => {
  it("lists the last months oldest first, across a year end", () => {
    expect(monthKeys(now, 4)).toEqual(["2025-12", "2026-01", "2026-02", "2026-03"]);
  });

  it("adds paid invoices of our subscriptions into the month they were paid", () => {
    const r = revenueByMonth(
      [
        { subscription: "sub_a", paidAt: at("2026-03-01T00:00:00Z"), amountPaid: 9900, currency: "usd" },
        { subscription: "sub_a", paidAt: at("2026-02-28T23:59:00Z"), amountPaid: 9900, currency: "usd" },
        { subscription: "sub_b", paidAt: at("2026-03-10T00:00:00Z"), amountPaid: 4950, currency: "USD" },
        { subscription: "sub_other", paidAt: at("2026-03-10T00:00:00Z"), amountPaid: 100000, currency: "usd" },
        { subscription: null, paidAt: at("2026-03-10T00:00:00Z"), amountPaid: 500, currency: "usd" },
        { subscription: "sub_a", paidAt: at("2026-03-11T00:00:00Z"), amountPaid: 9900, currency: "eur" },
        { subscription: "sub_a", paidAt: null, amountPaid: 9900, currency: "usd" },
        { subscription: "sub_a", paidAt: at("2024-01-01T00:00:00Z"), amountPaid: 9900, currency: "usd" },
      ],
      new Set(["sub_a", "sub_b"]),
      now,
      3,
    );
    expect(r.months).toEqual([
      { month: "2026-01", cents: 0, invoices: 0 },
      { month: "2026-02", cents: 9900, invoices: 1 },
      { month: "2026-03", cents: 14850, invoices: 2 },
    ]);
    expect(r.notOurs).toBe(2);
    expect(r.otherCurrency).toBe(1);
  });

  it("shows empty months as zero, not missing", () => {
    expect(revenueByMonth([], new Set(), now, 2).months.map((m) => m.cents)).toEqual([0, 0]);
  });
});
