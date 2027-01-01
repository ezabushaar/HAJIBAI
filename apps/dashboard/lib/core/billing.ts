// Billing rules and Stripe webhook handling. Pure: the database and the Stripe API are passed in.

export type Plan = "pilot" | "standard" | "trial" | "lite" | "starter" | "growth" | "pro";
export type BillingState = {
  plan: Plan;
  status: string;
  stripe_subscription_id?: string | null;
  trial_ends_at?: string | null;
  trial_call_limit?: number | null;
} | null;

const SERVICE_OK = new Set(["active", "trialing", "past_due"]);
const PAID_UP = new Set(["active", "trialing"]);
const ENDED = new Set(["canceled", "incomplete_expired", "unpaid"]);
const DAY = 86_400_000;

export type TrialStatus = {
  onTrial: boolean; // on the free trial and not paying
  active: boolean; // trial still usable: before its end date and calls left
  daysLeft: number;
  callsUsed: number;
  callLimit: number;
  callsLeft: number;
  endsAt: string | null;
};

// The free trial in plain numbers. A paying organization is never "on trial", whatever its plan says.
export function trialStatus(b: BillingState, callsUsed: number, now: number = Date.now()): TrialStatus {
  const onTrial = !!b && b.plan === "trial" && !SERVICE_OK.has(b.status);
  const limit = Math.max(0, b?.trial_call_limit ?? 0);
  const end = b?.trial_ends_at ? Date.parse(b.trial_ends_at) : NaN;
  const daysLeft = Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / DAY)) : 0;
  const used = Math.max(0, callsUsed);
  const callsLeft = Math.max(0, limit - used);
  return {
    onTrial,
    active: onTrial && Number.isFinite(end) && end > now && callsLeft > 0,
    daysLeft,
    callsUsed: used,
    callLimit: limit,
    callsLeft,
    endsAt: b?.trial_ends_at ?? null,
  };
}

// May the receptionist answer calls for this organization? A trial counts while it has days and
// calls left; without a call count only its date is checked.
export function canTakeCalls(b: BillingState, callsUsed = 0, now: number = Date.now()): boolean {
  if (!b) return false;
  if (b.plan === "pilot" || SERVICE_OK.has(b.status)) return true;
  return trialStatus(b, callsUsed, now).active;
}

// May this organization buy a phone number by itself? Pilot organizations are set up by staff.
// A trial may take one number, so the trial can be tried on a real line.
export function canBuyNumber(b: BillingState, now: number = Date.now()): boolean {
  if (!b || b.plan === "pilot") return false;
  if (PAID_UP.has(b.status)) return true;
  return b.plan === "trial" && trialStatus(b, 0, now).active;
}

export function needsCheckout(b: BillingState, callsUsed = 0, now: number = Date.now()): boolean {
  if (!b || b.plan === "pilot" || SERVICE_OK.has(b.status)) return false;
  return !trialStatus(b, callsUsed, now).active;
}

export type SubscriptionLike = {
  id: string;
  status: string;
  cancel_at_period_end: boolean;
  customer: string | { id: string };
  metadata?: Record<string, string> | null;
  items?: { data: Array<{ current_period_end?: number | null; price?: { lookup_key?: string | null } | null }> };
};

export type StripeEventLike = { id: string; type: string; data: { object: Record<string, unknown> } };

export type SubscriptionPatch = {
  status: string;
  stripe_customer_id: string;
  stripe_subscription_id: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  // Set when checkout named a plan (subscription metadata): the usage cap follows it.
  plan?: "lite" | "starter" | "growth" | "pro";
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
    ...(planOfSubscription(sub) ? { plan: planOfSubscription(sub) } : {}),
  };
}

// The plan the customer pays for now. The price's lookup key (hajib_<plan>_monthly) wins, because a
// switch in the Stripe billing portal changes the price but not the checkout metadata.
function planOfSubscription(sub: SubscriptionLike): "lite" | "starter" | "growth" | "pro" | undefined {
  for (const item of sub.items?.data ?? []) {
    const m = /^hajib_(lite|starter|growth|pro)_monthly$/.exec(item.price?.lookup_key ?? "");
    if (m) return m[1] as "lite" | "starter" | "growth" | "pro";
  }
  return planFromMetadata(sub.metadata);
}

function planFromMetadata(meta: Record<string, string> | null | undefined): "lite" | "starter" | "growth" | "pro" | undefined {
  const p = meta?.plan;
  return p === "lite" || p === "starter" || p === "growth" || p === "pro" ? p : undefined;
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
