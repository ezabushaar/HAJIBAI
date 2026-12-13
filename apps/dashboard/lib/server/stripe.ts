import type { PlanKey } from "@/lib/core/plans";
import "server-only";
import Stripe from "stripe";
import { config } from "./env";
import { requestOrigin } from "./origin";
import { ensurePortal, ensureWebhook, planPriceId } from "./stripe-setup";

let client: Stripe | null = null;

export function stripe(): Stripe | null {
  const key = config().stripeSecret;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

export type PlanPrice = { amountLabel: string; interval: string; productName: string | null };

let priceCache: { at: number; value: PlanPrice | null } | null = null;
const PRICE_TTL_MS = 10 * 60 * 1000;

// The plan price is read from Stripe, never written in code, so the page cannot show a wrong one.
export async function planPrice(): Promise<PlanPrice | null> {
  const s = stripe();
  const priceId = config().stripePrice;
  if (!s || !priceId) return null;
  if (priceCache && Date.now() - priceCache.at < PRICE_TTL_MS) return priceCache.value;
  let value: PlanPrice | null = null;
  try {
    const price = await s.prices.retrieve(priceId, { expand: ["product"] });
    if (price.active && price.unit_amount != null && price.recurring) {
      const product = price.product;
      const productName =
        typeof product === "object" && product !== null && "name" in product ? (product.name as string) : null;
      const amountLabel = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: price.currency.toUpperCase(),
        minimumFractionDigits: price.unit_amount % 100 === 0 ? 0 : 2,
      }).format(price.unit_amount / 100);
      const count = price.recurring.interval_count;
      const interval = count === 1 ? price.recurring.interval : `${count} ${price.recurring.interval}s`;
      value = { amountLabel, interval, productName };
    }
  } catch {
    value = null;
  }
  priceCache = { at: Date.now(), value };
  return value;
}

export async function createCheckoutUrl(input: {
  organizationId: string;
  email: string | null;
  customerId: string | null;
  plan?: PlanKey | null;
}): Promise<string | null> {
  const s = stripe();
  const c = config();
  if (!s) return null;
  // The chosen plan's price (found or created in Stripe); the single older price only when no plan was named.
  const price = input.plan ? await planPriceId(s, input.plan) : c.stripePrice;
  if (!price) return null;
  // Stripe must know where to send the payment result before anyone pays.
  await ensureWebhook(s);
  const origin = await requestOrigin();
  const session = await s.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    client_reference_id: input.organizationId,
    ...(input.customerId ? { customer: input.customerId } : input.email ? { customer_email: input.email } : {}),
    subscription_data: { metadata: { organization_id: input.organizationId, ...(input.plan ? { plan: input.plan } : {}) } },
    allow_promotion_codes: true,
    success_url: `${origin}/onboarding?paid=1`,
    cancel_url: `${origin}/onboarding?paid=0`,
  });
  return session.url;
}

export async function createPortalUrl(customerId: string): Promise<string | null> {
  const s = stripe();
  if (!s) return null;
  const session = await s.billingPortal.sessions.create({
    customer: customerId,
    configuration: await ensurePortal(s),
    return_url: `${await requestOrigin()}/dashboard/billing`,
  });
  return session.url;
}
