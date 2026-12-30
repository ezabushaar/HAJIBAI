// The plans HAJIB.AI sells. One list, read by the landing pages, the billing page, checkout and
// the usage cap, so a price or a minute count is written in one place only. Minutes cover calls in
// and calls out together. Prices decided by the owner on 2026-12-11.

export type PlanKey = "starter" | "growth" | "pro";

export type PlanTier = {
  key: PlanKey;
  priceCents: number;
  minutes: number;
};

export const PLANS: PlanTier[] = [
  { key: "starter", priceCents: 4900, minutes: 450 },
  { key: "growth", priceCents: 9900, minutes: 1000 },
  { key: "pro", priceCents: 19900, minutes: 2000 },
];

// The plan most businesses should start on; shown as recommended.
export const POPULAR: PlanKey = "growth";

export function isPlanKey(v: unknown): v is PlanKey {
  return v === "starter" || v === "growth" || v === "pro";
}

export function planOf(key: string | null | undefined): PlanTier | null {
  return PLANS.find((p) => p.key === key) ?? null;
}

// "$49" for whole dollars, "$49.50" otherwise.
export function dollars(cents: number): string {
  const whole = cents % 100 === 0;
  return `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}
