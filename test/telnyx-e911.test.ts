import { describe, expect, it } from "vitest";
import { createTelnyxEmergencyAddress, enableTelnyxEmergency, telnyxE911Status, telnyxEmergencyState } from "../apps/dashboard/lib/core/telnyx";

type Call = { url: string; method: string; body: unknown };
const fake = (replies: Array<[number, unknown]>) => {
  const calls: Call[] = [];
  const f = async (url: string, init?: { method?: string; body?: string }) => {
    calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body) : undefined });
    const [status, json] = replies.shift() ?? [500, {}];
    return new Response(JSON.stringify(json), { status });
  };
  return { f: f as never, calls };
};
const creds = { apiKey: "k" };

describe("Telnyx 911", () => {
  it("saves the address checked for 911", async () => {
    const { f, calls } = fake([[200, { data: { id: "addr1" } }]]);
    const id = await createTelnyxEmergencyAddress(creds, f, { business: "IMCA", street: "2846 Cold Spring Rd", city: "Indianapolis", region: "IN", postal: "46222" });
    expect(id).toBe("addr1");
    expect(calls[0].url).toMatch(/\/addresses$/);
    expect(calls[0].body).toMatchObject({ street_address: "2846 Cold Spring Rd", locality: "Indianapolis", administrative_area: "IN", postal_code: "46222", country_code: "US", validate_address: true });
  });
  it("says why a bad address was refused", async () => {
    const { f } = fake([[422, { errors: [{ code: "10015", detail: "street_address: did you mean 2846 COLD SPRING RD?" }] }]]);
    await expect(createTelnyxEmergencyAddress(creds, f, { business: "x", street: "1 Nowhere", city: "Indy", region: "IN", postal: "46222" })).rejects.toThrow(/could not find this address for 911: street_address/);
  });
  it("puts the address on the number and reads the state", async () => {
    const { f, calls } = fake([
      [202, { data: { emergency: { emergency_enabled: true, emergency_address_id: "addr1", emergency_status: "provisioning" } } }],
      [200, { data: { emergency: { emergency_enabled: true, emergency_address_id: "addr1", emergency_status: "active" } } }],
    ]);
    const s1 = await enableTelnyxEmergency(creds, f, "n1", "addr1");
    expect(calls[0].url).toMatch(/\/phone_numbers\/n1\/actions\/enable_emergency$/);
    expect(telnyxE911Status(s1, "addr1")).toBe("pending");
    const s2 = await telnyxEmergencyState(creds, f, "n1");
    expect(telnyxE911Status(s2, "addr1")).toBe("registered");
    expect(telnyxE911Status({ ...s2, addressId: "other" }, "addr1")).toBe("none");
    expect(telnyxE911Status({ ...s2, status: "provisioning-failed" }, "addr1")).toBe("failed");
  });
});

import { createPortingDraft } from "../apps/dashboard/lib/core/telnyx";

describe("Telnyx porting", () => {
  it("creates a draft order for the numbers", async () => {
    const { f, calls } = fake([[201, { data: [{ id: "po1", status: { value: "draft" } }] }]]);
    expect(await createPortingDraft(creds, f, ["+13175550101"], "hajib-abc")).toEqual({ id: "po1", status: "draft" });
    expect(calls[0].url).toMatch(/\/porting_orders$/);
    expect(calls[0].body).toMatchObject({ phone_numbers: ["+13175550101"], customer_reference: "hajib-abc" });
  });
});
