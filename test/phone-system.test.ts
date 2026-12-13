import { describe, expect, it } from "vitest";
import type { OutboundFacts } from "../apps/dashboard/lib/core/outbound.js";
import type { DialOptions } from "../apps/dashboard/lib/core/outbound-flow.js";
import { answerRing, placePhoneCall, type PhoneContext, type PhoneDeps } from "../apps/dashboard/lib/core/phone-flow.js";
import {
  companyNumber,
  e911Status,
  emergencyEmail,
  emergencyNumber,
  emergencyRecipients,
  emergencyTime,
  extensionNumber,
  nextCarrierStep,
  outsideCallReadiness,
  outsideCallerId,
  type Line,
  type Location,
} from "../apps/dashboard/lib/core/phone-system.js";

const ORG = "aaaaaaaa-0000-0000-0000-000000000001";
const USER = "a1111111-0000-0000-0000-000000000001";
const MAIN = "+13175550100";
const DIRECT = "+13175550101";
const NOW = new Date("2026-12-09T15:00:00Z");
const SHOP: Location = { id: "loc-shop", label: "Shop", street: "42 Oak St", detail: "Suite 2", city: "Indianapolis", state: "IN", postal: "46204", owned_by: null };
const HOME: Location = { id: "loc-home", label: "Home", street: "9 Elm St", detail: "", city: "Carmel", state: "IN", postal: "46032", owned_by: USER };

const line = (over: Partial<Line> = {}): Line => ({
  id: "11111111-aaaa-4aaa-8aaa-111111111111", user_id: USER, extension: "101", display_name: "Omar", direct_e164: null,
  cell_e164: null, ring_browser: true, ring_cell: false, take_calls: true, caller_id: "company", enabled: true,
  location_id: SHOP.id, location_confirmed_at: "2026-12-09T14:00:00Z", location_ip_hash: "a".repeat(64), ...over,
});

const ready = (over: Partial<Parameters<typeof outsideCallReadiness>[0]> = {}) =>
  outsideCallReadiness({
    line: line(), noticeAccepted: true, ipHash: "a".repeat(64), now: NOW, company: MAIN,
    numbers: [{ e164: MAIN, e911_location_id: SHOP.id, e911_status: "registered" }], locations: [SHOP, HOME], ...over,
  });

describe("dialing rules", () => {
  it("911 and 933 are recognized exactly, with no prefix needed and nothing else mistaken for them", () => {
    expect(emergencyNumber("911")).toBe("911");
    expect(emergencyNumber(" 9-1-1 ")).toBe("911");
    expect(emergencyNumber("933")).toBe("933");
    for (const x of ["9911", "1911", "+1911", "91", "411", 911, null]) expect(emergencyNumber(x)).toBeNull();
  });

  it("extensions are 3 to 5 digits and can never be 9xx or a service code", () => {
    expect(extensionNumber("101")).toBe("101");
    expect(extensionNumber("12345")).toBe("12345");
    for (const x of ["911", "933", "411", "011", "12", "123456", "9101"]) expect(extensionNumber(x)).toBeNull();
  });

  it("the business number is the first number that is not someone's direct line", () => {
    const nums = [{ e164: DIRECT, created_at: "2026-01-01" }, { e164: MAIN, created_at: "2026-02-01" }];
    expect(companyNumber(nums, [{ direct_e164: DIRECT }])).toBe(MAIN);
    expect(companyNumber(nums, [])).toBe(DIRECT);
  });

  it("customers see the direct number only when the line has one", () => {
    expect(outsideCallerId(line({ direct_e164: DIRECT, caller_id: "direct" }), MAIN, undefined)).toBe(DIRECT);
    expect(outsideCallerId(line({ direct_e164: DIRECT, caller_id: "direct" }), MAIN, "company")).toBe(MAIN);
    expect(outsideCallerId(line(), MAIN, "direct")).toBe(MAIN);
  });
});

describe("911 readiness for outside calls", () => {
  it("is ready at the business address with the notice accepted and the number registered there", () => {
    expect(ready()).toEqual({ ready: true, emergencyFrom: MAIN });
  });

  it("explains what is missing, in order", () => {
    expect(ready({ line: null })).toEqual({ ready: false, reason: "no_line" });
    expect(ready({ noticeAccepted: false })).toEqual({ ready: false, reason: "notice" });
    expect(ready({ line: line({ location_id: null }) })).toEqual({ ready: false, reason: "no_location" });
    // A new connection (or a week passing) means "confirm where you are" before the next call.
    expect(ready({ ipHash: "b".repeat(64) })).toEqual({ ready: false, reason: "confirm_location" });
    expect(ready({ now: new Date("2026-12-20T15:00:00Z") })).toEqual({ ready: false, reason: "confirm_location" });
    expect(ready({ numbers: [{ e164: MAIN, e911_location_id: SHOP.id, e911_status: "pending" }] })).toEqual({ ready: false, reason: "not_registered" });
  });

  it("working from home needs a number of your own whose 911 address follows you", () => {
    expect(ready({ line: line({ location_id: HOME.id }) })).toEqual({ ready: false, reason: "away_needs_direct" });
    const home = line({ location_id: HOME.id, direct_e164: DIRECT });
    expect(ready({ line: home, numbers: [{ e164: DIRECT, e911_location_id: SHOP.id, e911_status: "registered" }] })).toEqual({
      ready: false, reason: "not_registered",
    });
    expect(ready({ line: home, numbers: [{ e164: DIRECT, e911_location_id: HOME.id, e911_status: "registered" }] })).toEqual({
      ready: true, emergencyFrom: DIRECT,
    });
  });
});

describe("911 address at the carrier", () => {
  const want = { id: SHOP.id, carrier_address_sid: "AD" + "1".repeat(32) };
  const num = { e164: MAIN, e911_location_id: SHOP.id, e911_status: "none" as const };
  it("creates the address, assigns it, then waits for registered", () => {
    expect(nextCarrierStep({ ...num, carrierAddressSid: null, carrierStatus: "unregistered" }, { id: SHOP.id, carrier_address_sid: null })).toEqual({
      do: "create_address", location: SHOP.id,
    });
    expect(nextCarrierStep({ ...num, carrierAddressSid: null, carrierStatus: "unregistered" }, want)).toEqual({ do: "assign", addressSid: want.carrier_address_sid });
    expect(nextCarrierStep({ ...num, carrierAddressSid: want.carrier_address_sid, carrierStatus: "pending-registration" }, want)).toEqual({ do: "check" });
    expect(nextCarrierStep({ ...num, carrierAddressSid: want.carrier_address_sid, carrierStatus: "registered" }, want)).toEqual({ do: "nothing" });
  });
  it("removes an old address and waits until it is gone before adding the new one", () => {
    const old = "AD" + "2".repeat(32);
    expect(nextCarrierStep({ ...num, carrierAddressSid: old, carrierStatus: "registered" }, want)).toEqual({ do: "remove" });
    expect(nextCarrierStep({ ...num, carrierAddressSid: old, carrierStatus: "pending-unregistration" }, want)).toEqual({ do: "check" });
    expect(nextCarrierStep({ ...num, carrierAddressSid: old, carrierStatus: "unregistered" }, want)).toEqual({ do: "assign", addressSid: want.carrier_address_sid });
  });
  it("maps the carrier's status", () => {
    expect(e911Status("registered", true)).toBe("registered");
    expect(e911Status("pending-registration", true)).toBe("pending");
    expect(e911Status("registration-failure", true)).toBe("failed");
    expect(e911Status("registered", false)).toBe("removing");
  });
});

describe("911 notification (Kari's Law)", () => {
  it("goes to owners, admins and the extra addresses, once each", () => {
    expect(emergencyRecipients(["Owner@x.com", "admin@x.com"], ["owner@x.com", "desk@x.com", "bad"])).toEqual(["owner@x.com", "admin@x.com", "desk@x.com"]);
  });
  it("says who called, the callback number and the location", () => {
    const m = emergencyEmail({ business: "Bayt Grill", caller: "Omar", extension: "101", dialed: "911", callback: MAIN, location: "42 Oak St, Suite 2", registered: true, when: "now" });
    expect(m.subject).toBe("911 CALL from Omar (extension 101) at Bayt Grill");
    expect(m.text).toContain(MAIN);
    expect(m.text).toContain("42 Oak St, Suite 2");
  });
  it("gives the time in the business's own time zone, with the zone named", () => {
    const at = new Date("2026-12-12T02:10:00Z");
    expect(emergencyTime(at, "America/Indiana/Indianapolis")).toBe("Fri, Dec 11, 2026, 9:10 PM EST");
    expect(emergencyTime(at, "America/Los_Angeles")).toBe("Fri, Dec 11, 2026, 6:10 PM PST");
  });
  it("falls back to UTC, still named, when the zone is missing or unknown", () => {
    const at = new Date("2026-12-12T02:10:00Z");
    expect(emergencyTime(at, null)).toBe("Sat, Dec 12, 2026, 2:10 AM UTC");
    expect(emergencyTime(at, "Mars/Olympus")).toBe("Sat, Dec 12, 2026, 2:10 AM UTC");
  });
});

// ---- the flow, with fakes ----

function fakes(opts: { on?: boolean; ctx?: Partial<PhoneContext>; facts?: Partial<OutboundFacts> } = {}) {
  const dialed: Array<{ to: string; room: string; opts: DialOptions }> = [];
  const emergencies: Array<Record<string, unknown>> = [];
  const mails: Array<{ to: string[]; subject: string }> = [];
  const texts: string[] = [];
  const rings: Array<Record<string, unknown>> = [];
  const order: string[] = [];
  let n = 0;
  const ctx: PhoneContext = {
    business: "Bayt Grill", line: line(), lines: [line(), line({ id: "22222222-bbbb-4bbb-8bbb-222222222222", user_id: "u2", extension: "102", display_name: "Sara" })],
    noticeAccepted: true, locations: [SHOP], numbers: [{ e164: MAIN, e911_location_id: SHOP.id, e911_status: "registered" }],
    company: MAIN, adminEmails: ["owner@x.com"], extraEmails: [], ringSeconds: 25, timeZone: "America/Indiana/Indianapolis", ...opts.ctx,
  };
  const deps = {
    switch: opts.on === false ? { on: false } : { on: true, trunkId: "ST_test" },
    now: () => NOW,
    newId: () => `0000000${++n}-0000-4000-8000-000000000000`,
    facts: async () => ({
      from_e164: MAIN, business_name: "Bayt Grill", timezone: "America/Indiana/Indianapolis", blocked: false, known_caller: true,
      ai_consent: false, staff_today: 0, ai_today: 0, ai_to_number_today: 0, ai_active_to_number: false, usage_limited: false,
    billing_active: true,
      disabled: ["outbound"], ...opts.facts,
    }),
    messagePhone: async () => null,
    insertAttempt: async () => undefined,
    updateAttempt: async () => undefined,
    findAttemptByRoom: async () => null,
    insertCall: async () => "call-1",
    updateCall: async () => undefined,
    createRoom: async () => undefined,
    deleteRoom: async () => undefined,
    dial: async (_t: string, to: string, room: string, o: DialOptions) => {
      order.push("dial");
      dialed.push({ to, room, opts: o });
    },
    dispatchAgent: async () => undefined,
    browserToken: async (room: string) => ({ url: "wss://x", token: `t-${room}` }),
    phoneContext: async () => ctx,
    insertEmergency: async (row: Record<string, unknown>) => void emergencies.push(row),
    updateEmergency: async () => undefined,
    sendMail: async (to: string[], m: { subject: string; text: string }) => {
      order.push("mail");
      mails.push({ to, subject: m.subject });
      texts.push(m.text);
      return true;
    },
    background: (work: () => Promise<void>) => void work(),
    insertRing: async (row: Record<string, unknown>) => {
      rings.push(row);
      return "ring-1";
    },
    claimRing: async () => ({ room: "call-room", line_id: ctx.line!.id }),
    setRing: async () => undefined,
    lineToken: async (room: string, identity: string) => ({ url: "wss://x", token: `${identity}@${room}` }),
  } as unknown as PhoneDeps;
  return { deps, dialed, emergencies, mails, texts, rings, order };
}

const WHO = { orgId: ORG, userId: USER, role: "staff", ipHash: "a".repeat(64) };

describe("placing calls", () => {
  it("911 always dials, with the line's registered number as caller ID, even when outside calls are switched off for the business", async () => {
    const f = fakes();
    const out = await placePhoneCall(f.deps, WHO, { to: "911" });
    expect(out.body.status).toBe("dialing");
    expect(f.dialed).toEqual([expect.objectContaining({ to: "911", opts: expect.objectContaining({ fromNumber: MAIN }) })]);
    expect(f.emergencies[0]).toMatchObject({ dialed: "911", from_e164: MAIN, location_registered: true, caller_name: "Omar" });
    expect(f.mails).toEqual([{ to: ["owner@x.com"], subject: "911 CALL from Omar (extension 101) at Bayt Grill" }]);
    expect(f.texts[0]).toContain("Time: Wed, Dec 9, 2026, 10:00 AM EST");
    expect(f.texts[0]).not.toContain("GMT");
  });

  it("911 still dials with no notice accepted, no location and no line at all", async () => {
    const f = fakes({ ctx: { line: null, noticeAccepted: false } });
    const out = await placePhoneCall(f.deps, { ...WHO, role: "member" }, { to: "9 1 1" });
    expect(out.body.status).toBe("dialing");
    expect(f.dialed[0]!.to).toBe("911");
    expect(f.mails.length).toBe(1);
  });

  it("when calling is off, 911 says so plainly and the business is still told", async () => {
    const f = fakes({ on: false });
    const out = await placePhoneCall(f.deps, WHO, { to: "911" });
    expect(out.body.status).toBe("emergency_unavailable");
    expect(f.dialed).toEqual([]);
    expect(f.emergencies[0]).toMatchObject({ status: "not_attempted" });
    expect(f.mails.length).toBe(1);
  });

  it("outside calls wait until 911 is ready, and say why", async () => {
    const f = fakes({ ctx: { noticeAccepted: false } });
    const out = await placePhoneCall(f.deps, WHO, { to: "(317) 555-0177" });
    expect(out).toEqual({ status: 409, body: { error: "e911_not_ready", reason: "notice" } });
    expect(f.dialed).toEqual([]);
  });

  it("an outside call goes out from the number the person chose", async () => {
    const withDirect = line({ direct_e164: DIRECT, caller_id: "direct", location_id: HOME.id });
    const f = fakes({
      ctx: {
        line: withDirect, locations: [SHOP, HOME],
        numbers: [{ e164: MAIN, e911_location_id: SHOP.id, e911_status: "registered" }, { e164: DIRECT, e911_location_id: HOME.id, e911_status: "registered" }],
      },
      facts: { disabled: [] },
    });
    await placePhoneCall(f.deps, WHO, { to: "3175550177" });
    expect(f.dialed[0]).toMatchObject({ to: "+13175550177", opts: { fromNumber: DIRECT } });
    await placePhoneCall(f.deps, WHO, { to: "3175550177", callerId: "company" });
    expect(f.dialed[1]).toMatchObject({ opts: { fromNumber: MAIN } });
  });

  it("an extension rings a colleague's browser", async () => {
    const f = fakes();
    const out = await placePhoneCall(f.deps, WHO, { to: "102" });
    expect(out.body).toMatchObject({ status: "ringing", internal: true, to: "Sara" });
    expect(f.rings[0]).toMatchObject({ kind: "internal", from_label: "Omar (ext. 101)" });
    expect(f.dialed).toEqual([]);
  });

  it("answering a ring joins its call as a person on the line", async () => {
    const f = fakes();
    const out = await answerRing(f.deps, WHO, { ring: "33333333-cccc-4ccc-8ccc-333333333333" });
    expect(out.body).toMatchObject({ status: "answered", room: "call-room" });
    expect(String(out.body.token)).toMatch(/^line-11111111-/);
  });
});
