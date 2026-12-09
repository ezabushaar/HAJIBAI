import { describe, expect, it } from "vitest";
import {
  canBuyNumber,
  canTakeCalls,
  handleStripeEvent,
  needsCheckout,
  type BillingState,
  type StripeEventLike,
  type SubscriptionLike,
  type SubscriptionPatch,
} from "../apps/dashboard/lib/core/billing.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000001";

function world() {
  const state = {
    events: new Set<string>(),
    billing: new Map<string, NonNullable<BillingState>>([[ORG, { plan: "standard", status: "none", stripe_subscription_id: null }]]),
    customers: new Map<string, string>(),
    saved: [] as Array<{ org: string; patch: SubscriptionPatch }>,
    subs: new Map<string, SubscriptionLike>(),
  };
  const deps = {
    store: {
      eventSeen: async (id: string) => state.events.has(id),
      markEvent: async (id: string) => void state.events.add(id),
      billing: async (org: string) => state.billing.get(org) ?? null,
      orgForCustomer: async (customer: string) => state.customers.get(customer) ?? null,
      saveSubscription: async (org: string, patch: SubscriptionPatch) => {
        state.saved.push({ org, patch });
        state.billing.set(org, { plan: "standard", status: patch.status, stripe_subscription_id: patch.stripe_subscription_id });
        state.customers.set(patch.stripe_customer_id, org);
      },
      audit: async () => {},
    },
    stripe: {
      getSubscription: async (id: string) => {
        const s = state.subs.get(id);
        if (!s) throw new Error("no such subscription");
        return s;
      },
    },
  };
  return { state, deps };
}

const sub = (over: Partial<SubscriptionLike> = {}): SubscriptionLike => ({
  id: "sub_1", status: "active", cancel_at_period_end: false, customer: "cus_1",
  metadata: { organization_id: ORG }, items: { data: [{ current_period_end: 1800000000 }] }, ...over,
});
const event = (id: string, type: string, object: Record<string, unknown>): StripeEventLike => ({ id, type, data: { object } });
const checkout = (id = "evt_1") =>
  event(id, "checkout.session.completed", { mode: "subscription", subscription: "sub_1", client_reference_id: ORG, customer: "cus_1" });

describe("billing rules", () => {
  it.each([
    [{ plan: "pilot", status: "none" }, true, false, false],
    [{ plan: "standard", status: "none" }, false, false, true],
    [{ plan: "standard", status: "active" }, true, true, false],
    [{ plan: "standard", status: "trialing" }, true, true, false],
    [{ plan: "standard", status: "past_due" }, true, false, false],
    [{ plan: "standard", status: "unpaid" }, false, false, true],
    [{ plan: "standard", status: "canceled" }, false, false, true],
    [null, false, false, false],
  ] as Array<[BillingState, boolean, boolean, boolean]>)("%j", (b, calls, buy, checkoutNeeded) => {
    expect(canTakeCalls(b)).toBe(calls);
    expect(canBuyNumber(b)).toBe(buy);
    expect(needsCheckout(b)).toBe(checkoutNeeded);
  });
});

describe("stripe webhook events", () => {
  it("activates the organization after checkout", async () => {
    const { state, deps } = world();
    state.subs.set("sub_1", sub());
    expect(await handleStripeEvent(checkout(), deps)).toBe("applied");
    expect(state.saved).toEqual([{ org: ORG, patch: {
      status: "active", stripe_customer_id: "cus_1", stripe_subscription_id: "sub_1",
      current_period_end: "2027-01-15T08:00:00.000Z", cancel_at_period_end: false,
    } }]);
  });

  it("does nothing for a replayed event", async () => {
    const { state, deps } = world();
    state.subs.set("sub_1", sub());
    await handleStripeEvent(checkout(), deps);
    expect(await handleStripeEvent(checkout(), deps)).toBe("duplicate");
    expect(state.saved).toHaveLength(1);
  });

  it("saves the state Stripe reports now, not the stale one inside the event", async () => {
    const { state, deps } = world();
    state.subs.set("sub_1", sub({ status: "canceled" }));
    const stale = event("evt_2", "customer.subscription.updated", { id: "sub_1", status: "active" });
    expect(await handleStripeEvent(stale, deps)).toBe("applied");
    expect(state.saved[0]?.patch.status).toBe("canceled");
  });

  it("finds the organization by customer when the subscription has no metadata", async () => {
    const { state, deps } = world();
    state.customers.set("cus_1", ORG);
    state.subs.set("sub_1", sub({ metadata: {}, status: "past_due" }));
    expect(await handleStripeEvent(event("evt_3", "customer.subscription.updated", { id: "sub_1" }), deps)).toBe("applied");
    expect(state.saved[0]).toMatchObject({ org: ORG, patch: { status: "past_due" } });
  });

  it("ignores a late cancel of an old subscription once a newer one is active", async () => {
    const { state, deps } = world();
    state.billing.set(ORG, { plan: "standard", status: "active", stripe_subscription_id: "sub_2" });
    state.subs.set("sub_1", sub({ status: "canceled" }));
    expect(await handleStripeEvent(event("evt_4", "customer.subscription.deleted", { id: "sub_1" }), deps)).toBe("ignored");
    expect(state.saved).toEqual([]);
  });

  it("does not touch anything for an unknown organization or an unrelated event", async () => {
    const { state, deps } = world();
    state.subs.set("sub_1", sub({ metadata: { organization_id: "bbbbbbbb-0000-0000-0000-000000000002" } }));
    expect(await handleStripeEvent(event("evt_5", "customer.subscription.updated", { id: "sub_1" }), deps)).toBe("unknown_org");
    expect(await handleStripeEvent(event("evt_6", "invoice.paid", { id: "in_1" }), deps)).toBe("ignored");
    expect(await handleStripeEvent(event("evt_7", "checkout.session.completed", { mode: "payment" }), deps)).toBe("ignored");
    expect(state.saved).toEqual([]);
  });

  it("leaves a failed event unmarked so Stripe's retry is processed", async () => {
    const { state, deps } = world();
    await expect(handleStripeEvent(checkout("evt_8"), deps)).rejects.toThrow("no such subscription");
    expect(state.events.has("evt_8")).toBe(false);
    state.subs.set("sub_1", sub());
    expect(await handleStripeEvent(checkout("evt_8"), deps)).toBe("applied");
  });
});
