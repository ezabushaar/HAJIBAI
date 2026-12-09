// Self-serve phone number setup: check the rules, buy the number from the carrier, wire it to the
// voice platform, attach it to the organization. Pure: storage, carrier and wiring are passed in.
// Buying costs money, so every refusal happens before the carrier is called, and the whole flow is
// off unless the platform owner has switched provisioning on.
import { canBuyNumber, type BillingState } from "./billing";
import { isUsLocalE164 } from "./phone";

export type OrderStatus = "pending" | "purchased" | "active" | "failed";
export type Order = {
  id: string;
  organization_id: string;
  e164: string;
  status: OrderStatus;
  twilio_sid: string | null;
  created_at: string;
};

export type OrderStore = {
  billing(organizationId: string): Promise<BillingState>;
  platformNumberCount(): Promise<number>;
  liveOrder(organizationId: string): Promise<Order | null>;
  // Returns null when the organization already has a live order (enforced by a unique index).
  createOrder(organizationId: string, e164: string, userId: string): Promise<Order | null>;
  setOrder(orderId: string, patch: { status: OrderStatus; twilio_sid?: string; error?: string | null }): Promise<void>;
  attachNumber(organizationId: string, e164: string, twilioSid: string): Promise<void>;
  audit(organizationId: string, userId: string | null, action: string, detail: Record<string, unknown>): Promise<void>;
};

export type Carrier = {
  buy(e164: string, friendlyName: string): Promise<{ sid: string }>;
  findOwned(e164: string): Promise<{ sid: string; trunkSid: string | null } | null>;
  attachToTrunk(numberSid: string): Promise<void>;
};

export type SipWiring = { addNumber(e164: string): Promise<void> };

export type ProvisionDeps = {
  enabled: boolean;
  maxPlatformNumbers: number;
  store: OrderStore;
  carrier: Carrier;
  sip: SipWiring;
  now: () => Date;
};

export type RefusalReason =
  | "disabled"
  | "invalid_number"
  | "billing"
  | "has_number"
  | "platform_limit"
  | "carrier_failed"
  | "wiring_pending";

export type ProvisionResult = { ok: true; e164: string } | { ok: false; reason: RefusalReason; message: string };

const MESSAGES: Record<RefusalReason, string> = {
  disabled: "Number setup is not open yet. Please check back soon.",
  invalid_number: "That is not a US local number we can set up.",
  billing: "An active subscription is needed before choosing a number.",
  has_number: "This organization already has a phone number.",
  platform_limit: "We cannot add more numbers right now. Our team has been told.",
  carrier_failed: "That number could not be reserved. Nothing was charged for it. Please pick another.",
  wiring_pending: "Your number is reserved and we are finishing the connection. Try again in a minute.",
};

const refuse = (reason: RefusalReason): ProvisionResult => ({ ok: false, reason, message: MESSAGES[reason] });
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);
const PENDING_GRACE_MS = 2 * 60 * 1000;

export async function provisionNumber(
  deps: ProvisionDeps,
  input: { organizationId: string; userId: string; e164: string },
): Promise<ProvisionResult> {
  const { store, carrier } = deps;
  if (!deps.enabled) return refuse("disabled");
  if (!isUsLocalE164(input.e164)) return refuse("invalid_number");
  if (!canBuyNumber(await store.billing(input.organizationId))) return refuse("billing");

  const live = await store.liveOrder(input.organizationId);
  if (live) return live.status === "active" ? refuse("has_number") : resumeOrder(deps, live, input.userId);
  if ((await store.platformNumberCount()) >= deps.maxPlatformNumbers) {
    await store.audit(input.organizationId, input.userId, "number.platform_limit_hit", {});
    return refuse("platform_limit");
  }

  const order = await store.createOrder(input.organizationId, input.e164, input.userId);
  if (!order) return refuse("has_number");
  await store.audit(input.organizationId, input.userId, "number.order_started", { e164: input.e164 });

  let sid: string;
  try {
    sid = (await carrier.buy(input.e164, `hajib ${input.organizationId}`)).sid;
  } catch (e) {
    // A timeout can hide a purchase that went through. Ask the carrier before calling it a failure.
    const owned = await carrier.findOwned(input.e164).catch(() => null);
    if (!owned) {
      await store.setOrder(order.id, { status: "failed", error: errText(e) });
      await store.audit(input.organizationId, input.userId, "number.purchase_failed", { e164: input.e164, error: errText(e) });
      return refuse("carrier_failed");
    }
    sid = owned.sid;
  }
  await store.setOrder(order.id, { status: "purchased", twilio_sid: sid, error: null });
  await store.audit(input.organizationId, input.userId, "number.purchased", { e164: input.e164, twilio_sid: sid });
  return finishWiring(deps, { ...order, status: "purchased", twilio_sid: sid }, input.userId);
}

// Picks up an order that stopped half way. Safe to call any number of times.
export async function resumeOrder(deps: ProvisionDeps, order: Order, userId: string | null): Promise<ProvisionResult> {
  const { store, carrier } = deps;
  if (order.status === "active") return { ok: true, e164: order.e164 };
  if (order.status === "failed") return refuse("carrier_failed");
  if (order.status === "purchased" && order.twilio_sid) return finishWiring(deps, order, userId);

  const owned = await carrier.findOwned(order.e164);
  if (owned) {
    if (!owned.trunkSid) await carrier.attachToTrunk(owned.sid);
    await store.setOrder(order.id, { status: "purchased", twilio_sid: owned.sid, error: null });
    return finishWiring(deps, { ...order, status: "purchased", twilio_sid: owned.sid }, userId);
  }
  const age = deps.now().getTime() - new Date(order.created_at).getTime();
  if (age < PENDING_GRACE_MS) return refuse("wiring_pending");
  await store.setOrder(order.id, { status: "failed", error: "purchase never completed" });
  await store.audit(order.organization_id, userId, "number.order_expired", { e164: order.e164 });
  return refuse("carrier_failed");
}

async function finishWiring(deps: ProvisionDeps, order: Order, userId: string | null): Promise<ProvisionResult> {
  const { store, sip } = deps;
  const sid = order.twilio_sid as string;
  try {
    await sip.addNumber(order.e164);
    await store.attachNumber(order.organization_id, order.e164, sid);
    await store.setOrder(order.id, { status: "active", error: null });
    await store.audit(order.organization_id, userId, "number.activated", { e164: order.e164 });
    return { ok: true, e164: order.e164 };
  } catch (e) {
    await store.setOrder(order.id, { status: "purchased", twilio_sid: sid, error: errText(e) });
    await store.audit(order.organization_id, userId, "number.wiring_failed", { e164: order.e164, error: errText(e) });
    return refuse("wiring_pending");
  }
}
