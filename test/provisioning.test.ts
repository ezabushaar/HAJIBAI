import { describe, expect, it } from "vitest";
import type { BillingState } from "../apps/dashboard/lib/core/billing.js";
import {
  provisionNumber,
  resumeOrder,
  type Order,
  type ProvisionDeps,
} from "../apps/dashboard/lib/core/provisioning.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000001";
const USER = "a1111111-0000-0000-0000-000000000001";
const NUMBER = "+16295550123";
const T0 = new Date("2026-12-08T12:00:00Z");

function world(over: Partial<{ billing: BillingState; enabled: boolean; platformCount: number; max: number }> = {}) {
  const state = {
    orders: [] as Array<Order & { error?: string | null }>,
    attached: [] as Array<{ org: string; e164: string; sid: string }>,
    assigned: [] as Array<{ org: string; user: string; e164: string }>,
    audit: [] as string[],
    bought: [] as string[],
    owned: new Map<string, { sid: string; trunkSid: string | null }>(),
    sipNumbers: [] as string[],
    trunkAttached: [] as string[],
    buyError: null as Error | null,
    buyErrorAfterPurchase: false,
    sipError: null as Error | null,
    now: T0,
  };
  const deps: ProvisionDeps = {
    enabled: over.enabled ?? true,
    maxPlatformNumbers: over.max ?? 5,
    now: () => state.now,
    store: {
      billing: async () => (over.billing === undefined ? { plan: "standard", status: "active" } : over.billing),
      platformNumberCount: async () => over.platformCount ?? 0,
      liveOrder: async (org) =>
        state.orders.find((o) => o.organization_id === org && (o.status === "pending" || o.status === "purchased")) ?? null,
      numbers: async (org) => {
        const mine = state.attached.filter((a) => a.org === org);
        return { hasMain: mine.length > 0, count: mine.length };
      },
      assignDirect: async (org, user, e164) => void state.assigned.push({ org, user, e164 }),
      createOrder: async (org, e164, _user, kind, forUser) => {
        if (state.orders.some((o) => o.organization_id === org && (o.status === "pending" || o.status === "purchased"))) return null;
        const order: Order = {
          id: `order-${state.orders.length + 1}`, organization_id: org, e164, status: "pending",
          twilio_sid: null, created_at: state.now.toISOString(), kind, for_user: forUser,
        };
        state.orders.push(order);
        return { ...order };
      },
      setOrder: async (id, patch) => {
        const o = state.orders.find((x) => x.id === id);
        if (o) Object.assign(o, patch);
      },
      attachNumber: async (org, e164, sid) => void state.attached.push({ org, e164, sid }),
      audit: async (_org, _user, action) => void state.audit.push(action),
    },
    carrier: {
      buy: async (e164) => {
        if (state.buyError && !state.buyErrorAfterPurchase) throw state.buyError;
        state.bought.push(e164);
        state.owned.set(e164, { sid: "PN123", trunkSid: "TK1" });
        if (state.buyError) throw state.buyError;
        return { sid: "PN123" };
      },
      findOwned: async (e164) => state.owned.get(e164) ?? null,
      attachToTrunk: async (sid) => void state.trunkAttached.push(sid),
    },
    sip: {
      addNumber: async (e164) => {
        if (state.sipError) throw state.sipError;
        state.sipNumbers.push(e164);
      },
    },
  };
  return { state, deps };
}

const input = { organizationId: ORG, userId: USER, e164: NUMBER };

describe("automatic number setup", () => {
  it("buys, wires and attaches the number for a paid organization", async () => {
    const { state, deps } = world();
    expect(await provisionNumber(deps, input)).toEqual({ ok: true, e164: NUMBER });
    expect(state.bought).toEqual([NUMBER]);
    expect(state.sipNumbers).toEqual([NUMBER]);
    expect(state.attached).toEqual([{ org: ORG, e164: NUMBER, sid: "PN123" }]);
    expect(state.orders[0]).toMatchObject({ status: "active", twilio_sid: "PN123" });
    expect(state.audit).toEqual(["number.order_started", "number.purchased", "number.activated"]);
  });

  it.each([
    ["switch off", { enabled: false }, "disabled"],
    ["no subscription", { billing: { plan: "standard", status: "none" } as BillingState }, "billing"],
    ["canceled subscription", { billing: { plan: "standard", status: "canceled" } as BillingState }, "billing"],
    ["past due subscription", { billing: { plan: "standard", status: "past_due" } as BillingState }, "billing"],
    ["pilot organization", { billing: { plan: "pilot", status: "none" } as BillingState }, "billing"],
    ["missing billing row", { billing: null }, "billing"],
    ["platform cap reached", { platformCount: 5 }, "platform_limit"],
  ])("spends nothing when refused: %s", async (_label, over, reason) => {
    const { state, deps } = world(over);
    expect(await provisionNumber(deps, input)).toMatchObject({ ok: false, reason });
    expect(state.bought).toEqual([]);
    expect(state.attached).toEqual([]);
  });

  it.each(["+18005550123", "+19005550123", "+442071234567", "+1629555012", "6295550123", "+12115550123"])(
    "refuses %s before calling the carrier", async (e164) => {
      const { state, deps } = world();
      expect(await provisionNumber(deps, { ...input, e164 })).toMatchObject({ ok: false, reason: "invalid_number" });
      expect(state.bought).toEqual([]);
      expect(state.orders).toEqual([]);
    });

  it("never buys a second number for the same organization", async () => {
    const { state, deps } = world();
    await provisionNumber(deps, input);
    expect(await provisionNumber(deps, { ...input, e164: "+16295550199" })).toMatchObject({ ok: false, reason: "has_number" });
    expect(state.bought).toEqual([NUMBER]);
  });

  it("marks the order failed when the carrier refuses, and allows another try", async () => {
    const { state, deps } = world();
    state.buyError = new Error("number not available");
    expect(await provisionNumber(deps, input)).toMatchObject({ ok: false, reason: "carrier_failed" });
    expect(state.orders[0]).toMatchObject({ status: "failed", error: "number not available" });
    expect(state.attached).toEqual([]);
    state.buyError = null;
    expect(await provisionNumber(deps, { ...input, e164: "+16295550199" })).toEqual({ ok: true, e164: "+16295550199" });
  });

  it("keeps a number that was bought even though the carrier call timed out", async () => {
    const { state, deps } = world();
    state.buyError = new Error("timeout");
    state.buyErrorAfterPurchase = true;
    expect(await provisionNumber(deps, input)).toEqual({ ok: true, e164: NUMBER });
    expect(state.orders[0]).toMatchObject({ status: "active", twilio_sid: "PN123" });
  });

  it("holds a bought number when wiring fails, then finishes on retry without buying again", async () => {
    const { state, deps } = world();
    state.sipError = new Error("voice platform unavailable");
    expect(await provisionNumber(deps, input)).toMatchObject({ ok: false, reason: "wiring_pending" });
    expect(state.orders[0]).toMatchObject({ status: "purchased", twilio_sid: "PN123" });
    expect(state.attached).toEqual([]);
    state.sipError = null;
    expect(await provisionNumber(deps, { ...input, e164: "+16295550199" })).toEqual({ ok: true, e164: NUMBER });
    expect(state.bought).toEqual([NUMBER]);
    expect(state.attached).toEqual([{ org: ORG, e164: NUMBER, sid: "PN123" }]);
  });

  it("recovers a pending order whose purchase did go through", async () => {
    const { state, deps } = world();
    const order: Order = { id: "order-1", organization_id: ORG, e164: NUMBER, status: "pending", twilio_sid: null, created_at: T0.toISOString() };
    state.orders.push(order);
    state.owned.set(NUMBER, { sid: "PN777", trunkSid: null });
    expect(await resumeOrder(deps, order, USER)).toEqual({ ok: true, e164: NUMBER });
    expect(state.trunkAttached).toEqual(["PN777"]);
    expect(state.orders[0]).toMatchObject({ status: "active", twilio_sid: "PN777" });
  });

  it("waits on a fresh pending order, then expires it once it is clearly dead", async () => {
    const { state, deps } = world();
    const order: Order = { id: "order-1", organization_id: ORG, e164: NUMBER, status: "pending", twilio_sid: null, created_at: T0.toISOString() };
    state.orders.push(order);
    expect(await resumeOrder(deps, order, USER)).toMatchObject({ ok: false, reason: "wiring_pending" });
    expect(state.orders[0]?.status).toBe("pending");
    state.now = new Date(T0.getTime() + 5 * 60 * 1000);
    expect(await resumeOrder(deps, order, USER)).toMatchObject({ ok: false, reason: "carrier_failed" });
    expect(state.orders[0]?.status).toBe("failed");
    expect(state.bought).toEqual([]);
  });
});


describe("direct numbers for staff", () => {
  it("needs the main number first, then buys a direct number and gives it to that person", async () => {
    const { state, deps } = world();
    const staff = "b2222222-0000-0000-0000-000000000002";
    expect(await provisionNumber(deps, { ...input, e164: "+16295550124", kind: "direct", forUser: staff })).toMatchObject({ ok: false, reason: "needs_main" });
    expect(await provisionNumber(deps, input)).toEqual({ ok: true, e164: NUMBER });
    expect(await provisionNumber(deps, input)).toMatchObject({ ok: false, reason: "has_number" });
    expect(await provisionNumber(deps, { ...input, e164: "+16295550124", kind: "direct", forUser: staff })).toEqual({ ok: true, e164: "+16295550124" });
    expect(state.assigned).toEqual([{ org: ORG, user: staff, e164: "+16295550124" }]);
  });

  it("stops at the per-business limit", async () => {
    const { deps } = world();
    deps.maxPerOrganization = 1;
    await provisionNumber(deps, input);
    expect(await provisionNumber(deps, { ...input, e164: "+16295550124", kind: "direct", forUser: null })).toMatchObject({ ok: false, reason: "org_limit" });
  });

  it("gives a free trial its main number only", async () => {
    const trial = { plan: "trial", status: "none", trial_ends_at: new Date(Date.now() + 7 * 86_400_000).toISOString(), trial_call_limit: 50 } as BillingState;
    const { deps } = world({ billing: trial });
    expect(await provisionNumber(deps, input)).toEqual({ ok: true, e164: NUMBER });
    expect(await provisionNumber(deps, { ...input, e164: "+16295550124", kind: "direct", forUser: null })).toMatchObject({ ok: false, reason: "trial_limit" });
  });
});
