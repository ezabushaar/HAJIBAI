// Self-serve phone number setup: check the rules, buy the number from the carrier, wire it to the
// voice platform, attach it to the organization. Pure: storage, carrier and wiring are passed in.
// Buying costs money, so every refusal happens before the carrier is called, and the whole flow is
// off unless the platform owner has switched provisioning on.
import { canBuyNumber, trialStatus, type BillingState } from "./billing";
import { isUsLocalE164 } from "./phone";

export type OrderStatus = "pending" | "purchased" | "active" | "failed";
export type NumberKind = "main" | "direct";
// Where a number is bought. Twilio is the default and the back-up; Telnyx is tried first when set up.
export type CarrierName = "twilio" | "telnyx";
export type Order = {
  id: string;
  kind?: NumberKind;
  for_user?: string | null;
  organization_id: string;
  e164: string;
  status: OrderStatus;
  // The carrier's id for the number (a Twilio PN sid, or a Telnyx phone number id).
  twilio_sid: string | null;
  carrier?: CarrierName;
  created_at: string;
};

export type OrderStore = {
  billing(organizationId: string): Promise<BillingState>;
  platformNumberCount(): Promise<number>;
  // A purchase still in flight (pending or purchased). At most one per organization.
  liveOrder(organizationId: string): Promise<Order | null>;
  // Numbers the organization already has: whether one is its main number, and how many in all.
  numbers(organizationId: string): Promise<{ hasMain: boolean; count: number }>;
  // Returns null when another purchase is in flight, or a second main number (unique indexes).
  createOrder(organizationId: string, e164: string, userId: string, kind: NumberKind, forUser: string | null, carrier?: CarrierName): Promise<Order | null>;
  setOrder(orderId: string, patch: { status: OrderStatus; twilio_sid?: string; error?: string | null }): Promise<void>;
  attachNumber(organizationId: string, e164: string, twilioSid: string, kind: NumberKind, carrier?: CarrierName): Promise<void>;
  // A direct number bought for someone becomes their line's direct number.
  assignDirect(organizationId: string, userId: string, e164: string): Promise<void>;
  audit(organizationId: string, userId: string | null, action: string, detail: Record<string, unknown>): Promise<void>;
};

export type Carrier = {
  buy(e164: string, friendlyName: string): Promise<{ sid: string }>;
  findOwned(e164: string): Promise<{ sid: string; trunkSid: string | null } | null>;
  attachToTrunk(numberSid: string): Promise<void>;
};

// Adds the number to the LiveKit trunk that takes calls from its carrier.
export type SipWiring = { addNumber(e164: string, carrier?: CarrierName): Promise<void> };

export type ProvisionDeps = {
  enabled: boolean;
  maxPlatformNumbers: number;
  maxPerOrganization?: number;
  store: OrderStore;
  // Twilio. Other carriers, when set up, are in carriers.
  carrier: Carrier;
  carriers?: Partial<Record<Exclude<CarrierName, "twilio">, Carrier>>;
  sip: SipWiring;
  now: () => Date;
};

export type RefusalReason =
  | "disabled"
  | "invalid_number"
  | "billing"
  | "has_number"
  | "needs_main"
  | "org_limit"
  | "trial_limit"
  | "platform_limit"
  | "carrier_failed"
  | "wiring_pending";

export type ProvisionResult = { ok: true; e164: string } | { ok: false; reason: RefusalReason; message: string };

const MESSAGES: Record<RefusalReason, string> = {
  disabled: "Number setup is not open yet. Please check back soon.",
  invalid_number: "That is not a US local number we can set up.",
  billing: "An active subscription is needed before choosing a number.",
  has_number: "This organization already has a main phone number.",
  needs_main: "Get the business's main number first, then add direct numbers for your team.",
  org_limit: "Your business has reached its number limit. Contact us to add more.",
  trial_limit: "The free trial includes one phone number. Choose a plan under Plan and billing to add more.",
  platform_limit: "We cannot add more numbers right now. Our team has been told.",
  carrier_failed: "That number could not be reserved. Nothing was charged for it. Please pick another.",
  wiring_pending: "Your number is reserved and we are finishing the connection. Try again in a minute.",
};

const refuse = (reason: RefusalReason): ProvisionResult => ({ ok: false, reason, message: MESSAGES[reason] });
const carrierFor = (deps: ProvisionDeps, name: CarrierName | undefined): Carrier | null =>
  !name || name === "twilio" ? deps.carrier : (deps.carriers?.[name] ?? null);
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 300);
const PENDING_GRACE_MS = 2 * 60 * 1000;

export async function provisionNumber(
  deps: ProvisionDeps,
  input: { organizationId: string; userId: string; e164: string; kind?: NumberKind; forUser?: string | null; carrier?: CarrierName },
): Promise<ProvisionResult> {
  const kind: NumberKind = input.kind ?? "main";
  const { store } = deps;
  const carrierName: CarrierName = input.carrier ?? "twilio";
  const carrier = carrierFor(deps, carrierName);
  if (!deps.enabled || !carrier) return refuse("disabled");
  if (!isUsLocalE164(input.e164)) return refuse("invalid_number");
  const billing = await store.billing(input.organizationId);
  if (!canBuyNumber(billing)) return refuse("billing");

  const live = await store.liveOrder(input.organizationId);
  if (live) return resumeOrder(deps, live, input.userId);
  const have = await store.numbers(input.organizationId);
  if (kind === "main" && have.hasMain) return refuse("has_number");
  if (kind === "direct" && !have.hasMain) return refuse("needs_main");
  // A free trial (no card yet) gets its main number only, so trials cannot be used to collect numbers.
  if (trialStatus(billing, 0).onTrial && (kind !== "main" || have.count >= 1)) return refuse("trial_limit");
  if (have.count >= (deps.maxPerOrganization ?? 10)) return refuse("org_limit");
  if ((await store.platformNumberCount()) >= deps.maxPlatformNumbers) {
    await store.audit(input.organizationId, input.userId, "number.platform_limit_hit", {});
    return refuse("platform_limit");
  }

  const created = await store.createOrder(input.organizationId, input.e164, input.userId, kind, input.forUser ?? null, carrierName);
  if (!created) return refuse("has_number");
  const order: Order = { ...created, carrier: carrierName };
  await store.audit(input.organizationId, input.userId, "number.order_started", { e164: input.e164, carrier: carrierName });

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
  await store.audit(input.organizationId, input.userId, "number.purchased", { e164: input.e164, twilio_sid: sid, carrier: carrierName });
  return finishWiring(deps, { ...order, status: "purchased", twilio_sid: sid }, input.userId);
}

// Picks up an order that stopped half way. Safe to call any number of times.
export async function resumeOrder(deps: ProvisionDeps, order: Order, userId: string | null): Promise<ProvisionResult> {
  const { store } = deps;
  const carrier = carrierFor(deps, order.carrier);
  if (order.status === "active") return { ok: true, e164: order.e164 };
  if (!carrier) return refuse("wiring_pending");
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
    await sip.addNumber(order.e164, order.carrier ?? "twilio");
    await store.attachNumber(order.organization_id, order.e164, sid, order.kind ?? "main", order.carrier ?? "twilio");
    if (order.kind === "direct" && order.for_user) await store.assignDirect(order.organization_id, order.for_user, order.e164);
    await store.setOrder(order.id, { status: "active", error: null });
    await store.audit(order.organization_id, userId, "number.activated", { e164: order.e164 });
    return { ok: true, e164: order.e164 };
  } catch (e) {
    await store.setOrder(order.id, { status: "purchased", twilio_sid: sid, error: errText(e) });
    await store.audit(order.organization_id, userId, "number.wiring_failed", { e164: order.e164, error: errText(e) });
    return refuse("wiring_pending");
  }
}
