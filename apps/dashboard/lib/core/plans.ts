// The plans HAJIB.AI sells. One list, read by the landing pages, the billing page, checkout and
// the usage cap, so a price or a minute count is written in one place only. Minutes cover calls in
// and calls out together. Prices decided by the owner on 2026-12-11. Sold by the call since
// 2027-01-01 (pricing study): each plan includes a number of calls, with a fair-use average of
// 3 minutes a call. The database meters "call units": a month counts the larger of the calls
// answered and its minutes divided by 3, so `minutes` below is always calls x 3.

export type PlanKey = "lite" | "starter" | "growth" | "pro";

export type PlanTier = {
  key: PlanKey;
  priceCents: number;
  calls: number;
  minutes: number; // fair-use ceiling, calls x 3
};

export const MINUTES_PER_CALL = 3;

export const PLANS: PlanTier[] = [
  { key: "lite", priceCents: 1900, calls: 40, minutes: 120 },
  { key: "starter", priceCents: 4900, calls: 150, minutes: 450 },
  { key: "growth", priceCents: 9900, calls: 350, minutes: 1050 },
  { key: "pro", priceCents: 19900, calls: 800, minutes: 2400 },
];

// The plan most businesses should start on; shown as recommended.
export const POPULAR: PlanKey = "growth";

export function isPlanKey(v: unknown): v is PlanKey {
  return v === "lite" || v === "starter" || v === "growth" || v === "pro";
}

export function planOf(key: string | null | undefined): PlanTier | null {
  return PLANS.find((p) => p.key === key) ?? null;
}

// "$49" for whole dollars, "$49.50" otherwise.
export function dollars(cents: number): string {
  const whole = cents % 100 === 0;
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}
