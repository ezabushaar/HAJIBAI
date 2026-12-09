// The cost page's arithmetic. Pure: numbers come in, numbers go out. Every line says where it came
// from: "actual" (read from the provider), "estimate" (usage times a rate the owner typed in), or
// "fixed" (a monthly amount the owner typed in).

export type CostKind = "per_minute" | "per_call" | "monthly";
export type CostRate = { id: string; label: string; provider: string; kind: CostKind; amountUsd: number };
export type Source = "actual" | "estimate" | "fixed";
export type CostLine = { label: string; provider: string; source: Source; usd: number; detail: string };

export const COST_KINDS: Array<[CostKind, string]> = [
  ["per_minute", "Per call minute"],
  ["per_call", "Per call"],
  ["monthly", "Per month"],
];
export const isCostKind = (v: unknown): v is CostKind => v === "per_minute" || v === "per_call" || v === "monthly";

// A month in UTC: this month (offset 0) or an earlier one.
export function monthBounds(now: number, offset = 0) {
  const d = new Date(now);
  const from = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - offset, 1));
  const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
  const end = offset === 0 ? new Date(now) : to;
  const label = from.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const daysIn = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  const daysSoFar = Math.max(1, Math.min(daysIn, Math.ceil((end.getTime() - from.getTime()) / 86_400_000)));
  return { from: from.toISOString(), to: to.toISOString(), key: from.toISOString().slice(0, 7), label, daysIn, daysSoFar, partial: offset === 0 };
}

export type TwilioRecord = { category: string; description: string; count: string; countUnit: string; usage: string; usageUnit: string; price: string; priceUnit: string };
export type TwilioUsage = { totalUsd: number; currency: string; items: Array<{ category: string; description: string; usage: string; usd: number }> };

// Twilio's usage records for a month. "totalprice" is the bill; the other categories nest inside
// one another (calls holds calls-inbound), so they are shown as items, never added up.
export function readTwilioUsage(records: TwilioRecord[]): TwilioUsage {
  const total = records.find((r) => r.category === "totalprice");
  const currency = (total?.priceUnit || records[0]?.priceUnit || "usd").toLowerCase();
  const items = records
    .filter((r) => r.category !== "totalprice" && Number(r.price) > 0)
    .map((r) => ({ category: r.category, description: r.description, usage: `${r.usage} ${r.usageUnit}`.trim(), usd: Number(r.price) }))
    .sort((a, b) => b.usd - a.usd);
  return { totalUsd: total ? Number(total.price) || 0 : 0, currency, items };
}

export type CostInput = {
  minutes: number;
  calls: number;
  twilioUsd: number | null;
  stripeFeesUsd: number | null;
  rates: CostRate[];
  partialMonth: { daysSoFar: number; daysIn: number } | null;
};

export function costLines(i: CostInput): CostLine[] {
  const lines: CostLine[] = [];
  if (i.twilioUsd != null) lines.push({ label: "Twilio", provider: "Twilio", source: "actual", usd: i.twilioUsd, detail: "Phone numbers, call minutes and messages, as Twilio bills them" });
  if (i.stripeFeesUsd != null) lines.push({ label: "Stripe fees", provider: "Stripe", source: "actual", usd: i.stripeFeesUsd, detail: "Processing fees on this Stripe account" });
  for (const r of i.rates) {
    if (r.kind === "per_minute") {
      lines.push({ label: r.label, provider: r.provider, source: "estimate", usd: i.minutes * r.amountUsd, detail: `${fmtNum(i.minutes)} minutes x ${usd(r.amountUsd, 4)}` });
    } else if (r.kind === "per_call") {
      lines.push({ label: r.label, provider: r.provider, source: "estimate", usd: i.calls * r.amountUsd, detail: `${fmtNum(i.calls)} calls x ${usd(r.amountUsd, 4)}` });
    } else {
      // A monthly plan counts in full for a finished month and day by day for this month.
      const share = i.partialMonth ? i.partialMonth.daysSoFar / i.partialMonth.daysIn : 1;
      lines.push({
        label: r.label,
        provider: r.provider,
        source: "fixed",
        usd: r.amountUsd * share,
        detail: i.partialMonth ? `${usd(r.amountUsd)} a month, ${i.partialMonth.daysSoFar} of ${i.partialMonth.daysIn} days so far` : `${usd(r.amountUsd)} a month`,
      });
    }
  }
  return lines;
}

export function costSummary(lines: CostLine[], revenueUsd: number | null, minutes: number, calls: number) {
  const total = lines.reduce((a, l) => a + l.usd, 0);
  const bySource = { actual: 0, estimate: 0, fixed: 0 } as Record<Source, number>;
  for (const l of lines) bySource[l.source] += l.usd;
  const margin = revenueUsd == null ? null : revenueUsd - total;
  return {
    total,
    bySource,
    margin,
    marginShare: revenueUsd ? (revenueUsd - total) / revenueUsd : null,
    perMinute: minutes ? total / minutes : null,
    perCall: calls ? total / calls : null,
  };
}

// The usage cost of one organization: its minutes and calls at the owner's rates, plus a share of
// the actual Twilio bill in proportion to its minutes. Fixed monthly costs are not split.
export function orgUsageCost(o: { minutes: number; calls: number }, rates: CostRate[], twilioUsd: number | null, allMinutes: number) {
  const rated = rates.reduce((a, r) => a + (r.kind === "per_minute" ? o.minutes * r.amountUsd : r.kind === "per_call" ? o.calls * r.amountUsd : 0), 0);
  const twilioShare = twilioUsd != null && allMinutes > 0 ? (twilioUsd * o.minutes) / allMinutes : 0;
  return rated + twilioShare;
}

const fmtNum = (n: number) => n.toLocaleString("en-US");
export function usd(n: number, maxDigits = 2): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, maxDigits) }).format(n);
}

export function parseCostForm(f: Record<string, unknown>): { ok: true; value: { label: string; provider: string; kind: CostKind; amount: number } } | { ok: false } {
  const label = String(f.label ?? "").trim();
  const provider = String(f.provider ?? "").trim();
  const amount = Number(String(f.amount ?? "").replace(/[$,\s]/g, ""));
  if (label.length < 2 || label.length > 80 || provider.length > 40 || !isCostKind(f.kind) || !Number.isFinite(amount) || amount < 0 || amount > 1_000_000) return { ok: false };
  return { ok: true, value: { label, provider, kind: f.kind, amount: Math.round(amount * 10_000) / 10_000 } };
}
