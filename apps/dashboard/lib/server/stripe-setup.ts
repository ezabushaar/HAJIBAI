import "server-only";
import type Stripe from "stripe";
import { PLANS, type PlanKey } from "@/lib/core/plans";
import { adminDb } from "./admin-db";
import { config } from "./env";

// The site sets up its own Stripe pieces, so nobody copies keys or ids by hand:
//  - one monthly price per plan, found by lookup key (hajib_<plan>_monthly) and created if missing;
//  - one webhook endpoint for /api/stripe/webhook. Its signing secret is returned by Stripe only
//    when the endpoint is created, so it is kept in stripe_setup (service role only, never shown).
// Test and live keys each get their own row, so moving to a live key sets itself up again.

export const WEBHOOK_EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
];

const NAMES: Record<PlanKey, string> = { starter: "HAJIB.AI Starter", growth: "HAJIB.AI Growth", pro: "HAJIB.AI Pro" };

export function lookupKey(plan: PlanKey): string {
  return `hajib_${plan}_monthly`;
}

function mode(): "test" | "live" {
  return (config().stripeSecret ?? "").includes("_live_") ? "live" : "test";
}

const priceIds = new Map<string, string>();

export async function planPriceId(s: Stripe, plan: PlanKey): Promise<string> {
  const key = `${mode()}:${plan}`;
  const cached = priceIds.get(key);
  if (cached) return cached;
  const tier = PLANS.find((p) => p.key === plan)!;
  const found = await s.prices.list({ lookup_keys: [lookupKey(plan)], active: true, limit: 1 });
  let price = found.data[0];
  // A price whose amount no longer matches the plan list is replaced (the lookup key moves over).
  if (!price || price.unit_amount !== tier.priceCents || price.recurring?.interval !== "month") {
    price = await s.prices.create({
      currency: "usd",
      unit_amount: tier.priceCents,
      recurring: { interval: "month" },
      lookup_key: lookupKey(plan),
      transfer_lookup_key: true,
      product_data: { name: NAMES[plan], metadata: { app: "hajib", plan, minutes: String(tier.minutes) } },
      metadata: { app: "hajib", plan },
    });
  }
  priceIds.set(key, price.id);
  return price.id;
}

type SetupRow = { mode: string; webhook_endpoint_id: string | null; webhook_secret: string | null };

async function readRow(): Promise<SetupRow | null> {
  const { data, error } = await adminDb()
    .from("stripe_setup")
    .select("mode, webhook_endpoint_id, webhook_secret")
    .eq("mode", mode())
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as SetupRow | null) ?? null;
}

// The signing secret the webhook route checks. STRIPE_WEBHOOK_SECRET, when set, wins.
export async function webhookSecret(): Promise<string | null> {
  const fromEnv = config().stripeWebhookSecret;
  if (fromEnv) return fromEnv;
  return (await readRow())?.webhook_secret ?? null;
}

// Makes sure Stripe sends events to this site. Safe to call often: it does nothing when the stored
// endpoint still exists and points here.
export async function ensureWebhook(s: Stripe): Promise<void> {
  if (config().stripeWebhookSecret) return;
  const url = `${config().siteUrl}/api/stripe/webhook`;
  const row = await readRow();
  if (row?.webhook_endpoint_id && row.webhook_secret) {
    try {
      const ep = await s.webhookEndpoints.retrieve(row.webhook_endpoint_id);
      if (ep.url === url && ep.status === "enabled") return;
    } catch {
      // Deleted in Stripe: fall through and create a new one.
    }
  }
  // Remove endpoints this site made earlier whose secret was lost, so events are not sent twice.
  const existing = await s.webhookEndpoints.list({ limit: 100 });
  for (const ep of existing.data) {
    if (ep.url === url && ep.metadata?.app === "hajib" && ep.id !== row?.webhook_endpoint_id) {
      await s.webhookEndpoints.del(ep.id);
    }
  }
  const created = await s.webhookEndpoints.create({
    url,
    enabled_events: WEBHOOK_EVENTS,
    description: "HAJIB.AI dashboard (set up by the site)",
    metadata: { app: "hajib" },
  });
  const { error } = await adminDb()
    .from("stripe_setup")
    .upsert({ mode: mode(), webhook_endpoint_id: created.id, webhook_secret: created.secret ?? null, updated_at: new Date().toISOString() });
  if (error) {
    await s.webhookEndpoints.del(created.id).catch(() => undefined);
    throw new Error(error.message);
  }
}

// Run from the admin Status page: sets up (or confirms) the three plan prices and the webhook,
// and says what happened in plain words. Never returns a key or a secret.
export async function runStripeSetup(s: Stripe | null): Promise<{ ok: boolean; mode: string; detail: string }> {
  if (!s) return { ok: false, mode: mode(), detail: "No Stripe key on this site." };
  try {
    const ids: string[] = [];
    for (const p of PLANS) ids.push(`${NAMES[p.key]} ${await planPriceId(s, p.key)}`);
    await ensureWebhook(s);
    const row = config().stripeWebhookSecret ? null : await readRow();
    const hook = config().stripeWebhookSecret ? "webhook secret from STRIPE_WEBHOOK_SECRET" : `webhook ${row?.webhook_endpoint_id ?? "missing"}`;
    return { ok: true, mode: mode(), detail: `${ids.join(", ")}; ${hook}.` };
  } catch (e) {
    return { ok: false, mode: mode(), detail: e instanceof Error ? e.message : "Stripe setup failed." };
  }
}
