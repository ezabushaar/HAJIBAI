// Billing rules and Stripe webhook handling. Pure: the database and the Stripe API are passed in.

export type Plan = "pilot" | "standard";
export type BillingState = { plan: Plan; status: string; stripe_subscription_id?: string | null } | null;

const SERVICE_OK = new Set(["active", "trialing", "past_due"]);
const PAID_UP = new Set(["active", "trialing"]);
const ENDED = new Set(["canceled", "incomplete_expired", "unpaid"]);

// May the receptionist answer calls for this organization?
export function canTakeCalls(b: BillingState): boolean {
  if (!b) return false;
  return b.plan === "pilot" || SERVICE_OK.has(b.status);
}

// May this organization buy a phone number by itself? Pilot organizations are set up by staff.
export function canBuyNumber(b: BillingState): boolean {
  return !!b && b.plan === "standard" && PAID_UP.has(b.status);
}

export function needsCheckout(b: BillingState): boolean {
  return !!b && b.plan === "standard" && !SERVICE_OK.has(b.status);
}

export type SubscriptionLike = {
  id: string;
  status: string;
  cancel_at_period_end: boolean;
  customer: string | { id: string };
  metadata?: Record<string, string> | null;
  items?: { data: Array<{ current_period_end?: number | null }> };
};

export type StripeEventLike = { id: string; type: string; data: { object: Record<string, unknown> } };

export type SubscriptionPatch = {
  status: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

export type BillingStore = {
  eventSeen(id: string): Promise<boolean>;
  markEvent(id: string, type: string): Promise<void>;
  billing(organizationId: string): Promise<BillingState>;
  orgForCustomer(customerId: string): Promise<string | null>;
  saveSubscription(organizationId: string, patch: SubscriptionPatch): Promise<void>;
  audit(organizationId: string, action: string, detail: Record<string, unknown>): Promise<void>;
};

export type StripeApi = { getSubscription(id: string): Promise<SubscriptionLike> };

export type EventOutcome = "applied" | "duplicate" | "ignored" | "unknown_org";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

export function subscriptionPatch(sub: SubscriptionLike): SubscriptionPatch {
  const end = sub.items?.data?.[0]?.current_period_end;
  return {
    status: sub.status,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    current_period_end: typeof end === "number" ? new Date(end * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
  };
}

// Events can arrive late, twice or out of order. So an event is only a hint: the subscription is
// always read fresh from Stripe and its current state is what gets saved.
export async function handleStripeEvent(
  event: StripeEventLike,
  deps: { store: BillingStore; stripe: StripeApi },
): Promise<EventOutcome> {
  const { store, stripe } = deps;
  if (await store.eventSeen(event.id)) return "duplicate";
  const obj = event.data.object;
  let subscriptionId: string | null = null;
  let organizationId: string | null = null;

  if (event.type === "checkout.session.completed") {
    if (obj.mode !== "subscription") return finish("ignored");
    subscriptionId = typeof obj.subscription === "string" ? obj.subscription : null;
    organizationId = typeof obj.client_reference_id === "string" ? obj.client_reference_id : null;
  } else if (SUBSCRIPTION_EVENTS.has(event.type)) {
    subscriptionId = typeof obj.id === "string" ? obj.id : null;
  } else {
    return finish("ignored");
  }
  if (!subscriptionId) return finish("ignored");

  const sub = await stripe.getSubscription(subscriptionId);
  const patch = subscriptionPatch(sub);
  organizationId =
    organizationId ?? sub.metadata?.organization_id ?? (await store.orgForCustomer(patch.stripe_customer_id));
  if (!organizationId || !UUID.test(organizationId)) return finish("unknown_org");
  const current = await store.billing(organizationId);
  if (!current) return finish("unknown_org");

  // A late event about an old, ended subscription must not overwrite a newer one.
  const other = current.stripe_subscription_id && current.stripe_subscription_id !== sub.id;
  if (other && ENDED.has(sub.status)) return finish("ignored");

  await store.saveSubscription(organizationId, patch);
  await store.audit(organizationId, "billing.subscription_synced", { status: patch.status, event: event.type });
  return finish("applied");

  async function finish(outcome: EventOutcome): Promise<EventOutcome> {
    await store.markEvent(event.id, event.type);
    return outcome;
  }
}
