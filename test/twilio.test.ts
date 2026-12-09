import { describe, expect, it } from "vitest";
import { formatUs, isUsLocalE164, parseAreaCode, parseState } from "../apps/dashboard/lib/core/phone.js";
import {
  CarrierError,
  attachToTrunk,
  buyNumber,
  findOwnedNumber,
  searchLocalNumbers,
  type FetchLike,
} from "../apps/dashboard/lib/core/twilio.js";

const creds = { accountSid: "ACtest", user: "SKtest", secret: "s3cret" };

function fake(status: number, body: unknown) {
  const calls: Array<{ url: string; method: string; headers: Record<string, string>; body?: string }> = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, ...init });
    return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
  };
  return { calls, fetchImpl };
}

describe("phone helpers", () => {
  it("accepts US local numbers only", () => {
    expect(isUsLocalE164("+16292967244")).toBe(true);
    for (const bad of ["+18885550100", "+19005550100", "+13115550100", "+1629296724", "+966501234567", "16292967244"]) {
      expect(isUsLocalE164(bad)).toBe(false);
    }
  });
  it("formats and parses", () => {
    expect(formatUs("+16292967244")).toBe("(629) 296-7244");
    expect(parseAreaCode(" (317) ")).toBe("317");
    expect(parseAreaCode("17")).toBeNull();
    expect(parseAreaCode("011")).toBeNull();
    expect(parseState("in")).toBe("IN");
    expect(parseState("Indiana")).toBeNull();
  });
});

describe("twilio requests", () => {
  it("searches voice-enabled US local numbers with basic auth, and drops anything else", async () => {
    const { calls, fetchImpl } = fake(200, { available_phone_numbers: [
      { phone_number: "+13175550111", locality: "Indianapolis", region: "IN" },
      { phone_number: "+18005550111", locality: "", region: "" },
      { phone_number: "not a number" },
    ] });
    const found = await searchLocalNumbers(creds, fetchImpl, { areaCode: "317", state: "IN" }, 5);
    expect(found).toEqual([{ e164: "+13175550111", display: "(317) 555-0111", locality: "Indianapolis", region: "IN" }]);
    const call = calls[0]!;
    expect(call.method).toBe("GET");
    expect(call.url).toBe(
      "https://api.twilio.com/2010-04-01/Accounts/ACtest/AvailablePhoneNumbers/US/Local.json?VoiceEnabled=true&PageSize=5&AreaCode=317&InRegion=IN");
    expect(call.headers.Authorization).toBe("Basic " + Buffer.from("SKtest:s3cret").toString("base64"));
    expect(call.body).toBeUndefined();
  });

  it("buys a number straight onto the SIP trunk", async () => {
    const { calls, fetchImpl } = fake(201, { sid: "PNabc", phone_number: "+13175550111", trunk_sid: "TK1" });
    const owned = await buyNumber(creds, fetchImpl, { e164: "+13175550111", trunkSid: "TK1", friendlyName: "hajib org" });
    expect(owned).toEqual({ sid: "PNabc", e164: "+13175550111", trunkSid: "TK1" });
    const call = calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://api.twilio.com/2010-04-01/Accounts/ACtest/IncomingPhoneNumbers.json");
    expect(call.headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(new URLSearchParams(call.body).get("PhoneNumber")).toBe("+13175550111");
    expect(new URLSearchParams(call.body).get("TrunkSid")).toBe("TK1");
  });

  it("turns a carrier refusal into a CarrierError without leaking credentials", async () => {
    const { fetchImpl } = fake(400, { code: 21422, message: "PhoneNumber is not available", status: 400 });
    const err = await buyNumber(creds, fetchImpl, { e164: "+13175550111", trunkSid: "TK1", friendlyName: "x" }).catch((e) => e);
    expect(err).toBeInstanceOf(CarrierError);
    expect(err).toMatchObject({ status: 400, code: 21422, message: "PhoneNumber is not available" });
    expect(String(err.message)).not.toContain("s3cret");
  });

  it("rejects a purchase reply that has no number id", async () => {
    const { fetchImpl } = fake(201, {});
    await expect(buyNumber(creds, fetchImpl, { e164: "+13175550111", trunkSid: "TK1", friendlyName: "x" })).rejects.toThrow(/number id/);
  });

  it("looks up an owned number and attaches one to the trunk", async () => {
    const owned = fake(200, { incoming_phone_numbers: [{ sid: "PNabc", phone_number: "+13175550111", trunk_sid: null }] });
    expect(await findOwnedNumber(creds, owned.fetchImpl, "+13175550111")).toEqual({ sid: "PNabc", e164: "+13175550111", trunkSid: null });
    expect(owned.calls[0]!.url).toContain("IncomingPhoneNumbers.json?PhoneNumber=%2B13175550111");
    expect(await findOwnedNumber(creds, fake(200, { incoming_phone_numbers: [] }).fetchImpl, "+13175550111")).toBeNull();
    const attach = fake(200, { sid: "PNabc" });
    await attachToTrunk(creds, attach.fetchImpl, "PNabc", "TK1");
    expect(attach.calls[0]!.url).toBe("https://api.twilio.com/2010-04-01/Accounts/ACtest/IncomingPhoneNumbers/PNabc.json");
    expect(attach.calls[0]!.body).toBe("TrunkSid=TK1");
  });
});
