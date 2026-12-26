import { describe, expect, it } from "vitest";
import { provisionNumber, resumeOrder, type CarrierName, type Order, type ProvisionDeps } from "../apps/dashboard/lib/core/provisioning.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000002";
const USER = "a1111111-0000-0000-0000-000000000002";
const NUMBER = "+13175557000";

function world(withTelnyx = true) {
  const state = {
    orders: [] as Order[],
    attached: [] as Array<{ e164: string; sid: string; carrier?: CarrierName }>,
    sip: [] as Array<{ e164: string; carrier?: CarrierName }>,
    twilioBought: [] as string[],
    telnyxBought: [] as string[],
    telnyxOwned: new Map<string, { sid: string; trunkSid: string | null }>(),
    telnyxAttached: [] as string[],
  };
  const carrier = (name: "twilio" | "telnyx") => ({
    buy: async (e164: string) => {
      if (name === "twilio") state.twilioBought.push(e164);
      else {
        state.telnyxBought.push(e164);
        state.telnyxOwned.set(e164, { sid: "1293", trunkSid: "conn-1" });
      }
      return { sid: name === "twilio" ? "PN1" : "1293" };
    },
    findOwned: async (e164: string) => (name === "telnyx" ? (state.telnyxOwned.get(e164) ?? null) : null),
    attachToTrunk: async (sid: string) => void state.telnyxAttached.push(sid),
  });
  const deps: ProvisionDeps = {
    enabled: true,
    maxPlatformNumbers: 5,
    now: () => new Date("2026-12-25T20:00:00Z"),
    store: {
      billing: async () => ({ plan: "standard", status: "active" }),
      platformNumberCount: async () => 0,
      liveOrder: async () => state.orders.find((o) => o.status === "pending" || o.status === "purchased") ?? null,
      numbers: async () => ({ hasMain: state.attached.length > 0, count: state.attached.length }),
      createOrder: async (org, e164, _user, kind, forUser, carrierName) => {
        const order: Order = {
          id: `o${state.orders.length + 1}`, organization_id: org, e164, status: "pending", twilio_sid: null,
          carrier: carrierName, created_at: "2026-12-25T20:00:00Z", kind, for_user: forUser,
        };
        state.orders.push(order);
        return { ...order };
      },
      setOrder: async (id, patch) => void Object.assign(state.orders.find((o) => o.id === id)!, patch),
      attachNumber: async (_org, e164, sid, _kind, carrierName) => void state.attached.push({ e164, sid, carrier: carrierName }),
      assignDirect: async () => undefined,
      audit: async () => undefined,
    },
    carrier: carrier("twilio"),
    carriers: withTelnyx ? { telnyx: carrier("telnyx") } : {},
    sip: { addNumber: async (e164, carrierName) => void state.sip.push({ e164, carrier: carrierName }) },
  };
  return { state, deps };
}

describe("numbers from two carriers", () => {
  it("buys a Telnyx number from Telnyx and wires it to the Telnyx trunk", async () => {
    const { state, deps } = world();
    expect(await provisionNumber(deps, { organizationId: ORG, userId: USER, e164: NUMBER, carrier: "telnyx" })).toEqual({ ok: true, e164: NUMBER });
    expect(state.telnyxBought).toEqual([NUMBER]);
    expect(state.twilioBought).toEqual([]);
    expect(state.sip).toEqual([{ e164: NUMBER, carrier: "telnyx" }]);
    expect(state.attached).toEqual([{ e164: NUMBER, sid: "1293", carrier: "telnyx" }]);
    expect(state.orders[0]).toMatchObject({ status: "active", carrier: "telnyx", twilio_sid: "1293" });
  });

  it("still buys from Twilio when no carrier is named", async () => {
    const { state, deps } = world();
    expect(await provisionNumber(deps, { organizationId: ORG, userId: USER, e164: "+16295550123" })).toMatchObject({ ok: true });
    expect(state.twilioBought).toEqual(["+16295550123"]);
    expect(state.sip).toEqual([{ e164: "+16295550123", carrier: "twilio" }]);
  });

  it("refuses a Telnyx number while Telnyx is not set up, before anything is bought", async () => {
    const { state, deps } = world(false);
    expect(await provisionNumber(deps, { organizationId: ORG, userId: USER, e164: NUMBER, carrier: "telnyx" })).toMatchObject({ ok: false, reason: "disabled" });
    expect(state.orders).toEqual([]);
  });

  it("finishes a Telnyx order that stopped half way, on the right carrier", async () => {
    const { state, deps } = world();
    state.telnyxOwned.set(NUMBER, { sid: "1293", trunkSid: null });
    const order: Order = { id: "o9", organization_id: ORG, e164: NUMBER, status: "pending", twilio_sid: null, carrier: "telnyx", created_at: "2026-12-25T19:59:00Z", kind: "main" };
    state.orders.push(order);
    expect(await resumeOrder(deps, order, USER)).toEqual({ ok: true, e164: NUMBER });
    expect(state.telnyxAttached).toEqual(["1293"]);
    expect(state.sip).toEqual([{ e164: NUMBER, carrier: "telnyx" }]);
  });
});
