import { describe, expect, it } from "vitest";
import {
  searchLocalNumbersWithTotal,
  buyNumber,
  createLiveKitConnection,
  findOwnedNumber,
  searchLocalNumbers,
  TELNYX_SIGNALING_IPS,
} from "../apps/dashboard/lib/core/telnyx.js";
import { trunkLiveKitHosts, type FetchLike } from "../apps/dashboard/lib/core/twilio.js";

type Call = { url: string; method: string; headers: Record<string, string>; body?: string };

function fake(responses: Array<{ status?: number; json: unknown }>) {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, ...init });
    const r = responses.shift() ?? { status: 500, json: {} };
    const status = r.status ?? 200;
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(r.json) };
  };
  return { calls, fetchImpl };
}

const creds = { apiKey: "KEY_test_not_real" };
const noWait = { wait: async () => undefined };

const available = (phone: string, over: Record<string, unknown> = {}) => ({
  record_type: "available_phone_number",
  phone_number: phone,
  best_effort: false,
  region_information: [
    { region_type: "country_code", region_name: "US" },
    { region_type: "rate_center", region_name: "INDIANAPOLIS" },
    { region_type: "state", region_name: "IN" },
  ],
  cost_information: { upfront_cost: "1.00", monthly_cost: "1.00", currency: "USD" },
  ...over,
});

describe("Telnyx number search", () => {
  it("asks for local numbers in the area code only, with best effort off", async () => {
    const { calls, fetchImpl } = fake([{ json: { data: [] } }]);
    await searchLocalNumbers(creds, fetchImpl, { areaCode: "317", state: "IN" }, 100);
    const url = new URL(calls[0]!.url);
    expect(url.origin + url.pathname).toBe("https://api.telnyx.com/v2/available_phone_numbers");
    expect(url.searchParams.get("filter[country_code]")).toBe("US");
    expect(url.searchParams.get("filter[phone_number_type]")).toBe("local");
    expect(url.searchParams.get("filter[best_effort]")).toBe("false");
    expect(url.searchParams.get("filter[national_destination_code]")).toBe("317");
    expect(url.searchParams.get("filter[administrative_area]")).toBe("IN");
    expect(url.searchParams.get("filter[limit]")).toBe("100");
    expect(calls[0]!.headers.Authorization).toBe("Bearer KEY_test_not_real");
  });

  it("keeps only real 317 numbers at the normal price, marked as Telnyx", async () => {
    const { fetchImpl } = fake([
      {
        json: {
          data: [
            available("+13175550123"),
            available("+14635550123"),
            available("+13175550124", { best_effort: true }),
            available("+13175557777", { cost_information: { upfront_cost: "25.00", monthly_cost: "10.00" } }),
            available("not a number"),
          ],
        },
      },
    ]);
    const out = await searchLocalNumbers(creds, fetchImpl, { areaCode: "317" });
    expect(out).toEqual([{ e164: "+13175550123", display: "(317) 555-0123", locality: "Indianapolis", region: "IN", carrier: "telnyx" }]);
  });

  it("reports how many numbers Telnyx says it has in all", async () => {
    const { fetchImpl } = fake([{ json: { data: [available("+13175550123")], meta: { total_results: 10, best_effort_results: 0 } } }]);
    const out = await searchLocalNumbersWithTotal(creds, fetchImpl, { areaCode: "317" }, 500);
    expect(out.total).toBe(10);
    expect(out.numbers).toHaveLength(1);
  });

  it("turns a Telnyx error into a readable message", async () => {
    const { fetchImpl } = fake([{ status: 401, json: { errors: [{ code: "10009", title: "Authentication failed", detail: "The API key is not valid." }] } }]);
    await expect(searchLocalNumbers(creds, fetchImpl, { areaCode: "317" })).rejects.toMatchObject({ message: "The API key is not valid.", status: 401, code: 10009 });
  });
});

describe("Telnyx number purchase", () => {
  it("orders the number on the LiveKit connection and returns the number id", async () => {
    const { calls, fetchImpl } = fake([
      { json: { data: { id: "order-1", status: "pending" } } },
      { json: { data: { id: "order-1", status: "success" } } },
      { json: { data: [{ id: "999", phone_number: "+13175550123", connection_id: "conn-1" }] } },
    ]);
    expect(await buyNumber(creds, fetchImpl, { e164: "+13175550123", connectionId: "conn-1", reference: "hajib org" }, noWait)).toEqual({ sid: "999" });
    expect(calls[0]!.method).toBe("POST");
    expect(calls[0]!.url).toBe("https://api.telnyx.com/v2/number_orders");
    expect(JSON.parse(calls[0]!.body!)).toEqual({ phone_numbers: [{ phone_number: "+13175550123" }], connection_id: "conn-1", customer_reference: "hajib org" });
    expect(calls[1]!.url).toBe("https://api.telnyx.com/v2/number_orders/order-1");
  });

  it("fails when Telnyx says the order failed", async () => {
    const { fetchImpl } = fake([{ json: { data: { id: "order-1", status: "failure" } } }]);
    await expect(buyNumber(creds, fetchImpl, { e164: "+13175550123", connectionId: "conn-1", reference: "x" }, noWait)).rejects.toThrow(/could not complete/);
  });

  it("fails when the order is still pending and the number is not on the account", async () => {
    const pending = { json: { data: { id: "order-1", status: "pending" } } };
    const { fetchImpl } = fake([pending, pending, pending, { json: { data: [] } }]);
    await expect(
      buyNumber(creds, fetchImpl, { e164: "+13175550123", connectionId: "conn-1", reference: "x" }, { ...noWait, tries: 2 }),
    ).rejects.toThrow(/still pending/);
  });

  it("finds only the exact number", async () => {
    const { calls, fetchImpl } = fake([{ json: { data: [{ id: "1", phone_number: "+13175550120" }, { id: "2", phone_number: "+13175550123" }] } }]);
    expect(await findOwnedNumber(creds, fetchImpl, "+13175550123")).toEqual({ sid: "2", trunkSid: null });
    expect(new URL(calls[0]!.url).searchParams.get("filter[phone_number]")).toBe("3175550123");
  });
});

describe("Telnyx connection to LiveKit", () => {
  it("creates an FQDN connection that sends +E.164 numbers over TCP", async () => {
    const { calls, fetchImpl } = fake([{ json: { data: { id: "conn-9" } } }]);
    expect(await createLiveKitConnection(creds, fetchImpl, "HAJIB LiveKit")).toBe("conn-9");
    expect(calls[0]!.url).toBe("https://api.telnyx.com/v2/fqdn_connections");
    expect(JSON.parse(calls[0]!.body!)).toMatchObject({
      active: true,
      connection_name: "HAJIB LiveKit",
      transport_protocol: "TCP",
      inbound: { ani_number_format: "+E.164", dnis_number_format: "+e164" },
    });
  });

  it("lists Telnyx's US signaling addresses for the LiveKit trunk", () => {
    expect(TELNYX_SIGNALING_IPS).toEqual(expect.arrayContaining(["192.76.120.10", "64.16.250.10"]));
    expect(TELNYX_SIGNALING_IPS.every((ip) => /^\d+\.\d+\.\d+\.\d+$/.test(ip))).toBe(true);
  });

  it("reads LiveKit's SIP address from the Twilio trunk without changing it", async () => {
    const { calls, fetchImpl } = fake([
      {
        json: {
          origination_urls: [
            { sip_url: "sip:abc123xyz.sip.livekit.cloud;transport=tcp" },
            { sip_url: "sip:other.example.com" },
          ],
        },
      },
    ]);
    const twilio = { accountSid: "AC1", user: "SK1", secret: "s" };
    expect(await trunkLiveKitHosts(twilio, fetchImpl, "TK1")).toEqual(["abc123xyz.sip.livekit.cloud"]);
    expect(calls[0]!.method).toBe("GET");
    expect(calls[0]!.url).toBe("https://trunking.twilio.com/v1/Trunks/TK1/OriginationUrls?PageSize=20");
  });
});
