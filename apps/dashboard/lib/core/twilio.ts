// Twilio REST calls used for self-serve numbers. Pure: credentials and fetch are passed in, so this
// file never reads the environment and can be tested without the network. Never log credentials.
import { formatUs, isUsLocalE164 } from "./phone";

export type TwilioCreds = { accountSid: string; user: string; secret: string };

export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

// carrier: where the number is bought from. Missing means Twilio.
export type AvailableNumber = { e164: string; display: string; locality: string; region: string; carrier?: "twilio" | "telnyx" };
export type OwnedNumber = { sid: string; e164: string; trunkSid: string | null };

export class CarrierError extends Error {
  constructor(message: string, readonly status: number, readonly code: number | null) {
    super(message);
    this.name = "CarrierError";
  }
}

const BASE = "https://api.twilio.com/2010-04-01";

async function call(
  creds: TwilioCreds,
  fetchImpl: FetchLike,
  method: "GET" | "POST",
  path: string,
  params: Record<string, string> = {},
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = {
    Authorization: "Basic " + Buffer.from(`${creds.user}:${creds.secret}`).toString("base64"),
    Accept: "application/json",
  };
  let url = `${BASE}/Accounts/${encodeURIComponent(creds.accountSid)}${path}`;
  let body: string | undefined;
  const encoded = new URLSearchParams(params).toString();
  if (method === "GET") {
    if (encoded) url += `?${encoded}`;
  } else {
    body = encoded;
    headers["Content-Type"] = "application/x-www-form-urlencoded";
  }
  const res = await fetchImpl(url, { method, headers, body });
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const message = typeof json.message === "string" ? json.message : `carrier request failed (${res.status})`;
    throw new CarrierError(message, res.status, typeof json.code === "number" ? json.code : null);
  }
  return json;
}

export async function searchLocalNumbers(
  creds: TwilioCreds,
  fetchImpl: FetchLike,
  query: { areaCode?: string | null; state?: string | null; postalCode?: string | null; locality?: string | null; contains?: string | null },
  limit = 12,
): Promise<AvailableNumber[]> {
  const params: Record<string, string> = { VoiceEnabled: "true", PageSize: String(limit) };
  if (query.areaCode) params.AreaCode = query.areaCode;
  if (query.state) params.InRegion = query.state;
  if (query.postalCode) params.InPostalCode = query.postalCode;
  if (query.locality) params.InLocality = query.locality;
  if (query.contains) params.Contains = query.contains;
  const json = await call(creds, fetchImpl, "GET", "/AvailablePhoneNumbers/US/Local.json", params);
  const list = Array.isArray(json.available_phone_numbers) ? json.available_phone_numbers : [];
  const out: AvailableNumber[] = [];
  for (const raw of list as Array<Record<string, unknown>>) {
    const e164 = typeof raw.phone_number === "string" ? raw.phone_number : "";
    if (!isUsLocalE164(e164)) continue;
    out.push({
      e164,
      display: formatUs(e164),
      locality: typeof raw.locality === "string" ? raw.locality : "",
      region: typeof raw.region === "string" ? raw.region : "",
    });
  }
  return out;
}

// The LiveKit SIP address the Twilio trunk sends calls to (its origination URL), for example
// "abc123.sip.livekit.cloud". Read only: nothing on the trunk is changed.
export async function trunkLiveKitHosts(creds: TwilioCreds, fetchImpl: FetchLike, trunkSid: string): Promise<string[]> {
  const url = `https://trunking.twilio.com/v1/Trunks/${encodeURIComponent(trunkSid)}/OriginationUrls?PageSize=20`;
  const res = await fetchImpl(url, {
    method: "GET",
    headers: { Authorization: "Basic " + Buffer.from(`${creds.user}:${creds.secret}`).toString("base64"), Accept: "application/json" },
  });
  const text = await res.text();
  if (!res.ok) throw new CarrierError(`carrier request failed (${res.status})`, res.status, null);
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }
  const urls = Array.isArray(json.origination_urls) ? (json.origination_urls as Array<Record<string, unknown>>) : [];
  const hosts: string[] = [];
  for (const u of urls) {
    const m = /^sips?:([^;:>\s]+)/i.exec(typeof u.sip_url === "string" ? u.sip_url : "");
    const host = m?.[1]?.toLowerCase() ?? "";
    if (host.endsWith(".sip.livekit.cloud") && !hosts.includes(host)) hosts.push(host);
  }
  return hosts;
}

// Buys the number and attaches it to the SIP trunk in one request. This spends money.
export async function buyNumber(
  creds: TwilioCreds,
  fetchImpl: FetchLike,
  input: { e164: string; trunkSid: string; friendlyName: string },
): Promise<OwnedNumber> {
  const json = await call(creds, fetchImpl, "POST", "/IncomingPhoneNumbers.json", {
    PhoneNumber: input.e164,
    TrunkSid: input.trunkSid,
    FriendlyName: input.friendlyName.slice(0, 64),
  });
  const sid = typeof json.sid === "string" ? json.sid : "";
  if (!sid.startsWith("PN")) throw new CarrierError("carrier did not return a number id", 502, null);
  return { sid, e164: input.e164, trunkSid: typeof json.trunk_sid === "string" ? json.trunk_sid : null };
}

export async function findOwnedNumber(
  creds: TwilioCreds,
  fetchImpl: FetchLike,
  e164: string,
): Promise<OwnedNumber | null> {
  const json = await call(creds, fetchImpl, "GET", "/IncomingPhoneNumbers.json", { PhoneNumber: e164 });
  const list = Array.isArray(json.incoming_phone_numbers) ? json.incoming_phone_numbers : [];
  for (const raw of list as Array<Record<string, unknown>>) {
    if (raw.phone_number === e164 && typeof raw.sid === "string") {
      return { sid: raw.sid, e164, trunkSid: typeof raw.trunk_sid === "string" ? raw.trunk_sid : null };
    }
  }
  return null;
}

export async function attachToTrunk(
  creds: TwilioCreds,
  fetchImpl: FetchLike,
  numberSid: string,
  trunkSid: string,
): Promise<void> {
  await call(creds, fetchImpl, "POST", `/IncomingPhoneNumbers/${encodeURIComponent(numberSid)}.json`, {
    TrunkSid: trunkSid,
  });
}

// Sends one text message. `from` is a Twilio number (+digits) or a messaging service id (MG...).
// Only the staff notification sender calls this, and only when ALLOW_REAL_OUTBOUND is on.
export async function sendSms(
  creds: TwilioCreds,
  fetchImpl: FetchLike,
  input: { from: string; to: string; body: string },
): Promise<string> {
  const params: Record<string, string> = { To: input.to, Body: input.body.slice(0, 1600) };
  if (/^MG[0-9a-f]{32}$/i.test(input.from)) params.MessagingServiceSid = input.from;
  else params.From = input.from;
  const json = await call(creds, fetchImpl, "POST", "/Messages.json", params);
  const sid = typeof json.sid === "string" ? json.sid : "";
  if (!/^(SM|MM)/.test(sid)) throw new CarrierError("carrier did not return a message id", 502, null);
  return sid;
}

// 911 addresses (Emergency Calling for SIP Trunking). Read on 2026-12-09:
// https://www.twilio.com/docs/sip-trunking/api/emergency-calling (Address with EmergencyEnabled,
// then EmergencyAddressSid on the IncomingPhoneNumber; to change it, clear it, wait for
// "unregistered", then set the new one). Registering an address costs money per number per month,
// so callers of these only run with E911_PROVISIONING=1.
export type EmergencyNumber = { sid: string; addressSid: string | null; status: string | null };

export async function emergencyState(creds: TwilioCreds, fetchImpl: FetchLike, e164: string): Promise<EmergencyNumber | null> {
  const json = await call(creds, fetchImpl, "GET", "/IncomingPhoneNumbers.json", { PhoneNumber: e164 });
  const list = Array.isArray(json.incoming_phone_numbers) ? json.incoming_phone_numbers : [];
  for (const raw of list as Array<Record<string, unknown>>) {
    if (raw.phone_number === e164 && typeof raw.sid === "string") {
      return {
        sid: raw.sid,
        addressSid: typeof raw.emergency_address_sid === "string" && raw.emergency_address_sid ? raw.emergency_address_sid : null,
        status: typeof raw.emergency_address_status === "string" ? raw.emergency_address_status : null,
      };
    }
  }
  return null;
}

export async function createEmergencyAddress(
  creds: TwilioCreds,
  fetchImpl: FetchLike,
  a: { customerName: string; friendlyName: string; street: string; detail: string; city: string; region: string; postal: string },
): Promise<string> {
  const params: Record<string, string> = {
    CustomerName: a.customerName.slice(0, 100),
    FriendlyName: a.friendlyName.slice(0, 60),
    Street: a.street,
    City: a.city,
    Region: a.region,
    PostalCode: a.postal,
    IsoCountry: "US",
    EmergencyEnabled: "true",
  };
  if (a.detail.trim()) params.StreetSecondary = a.detail.trim();
  const json = await call(creds, fetchImpl, "POST", "/Addresses.json", params);
  if (typeof json.sid !== "string") throw new CarrierError("no address id returned", 502, null);
  return json.sid;
}

export async function setEmergencyAddress(creds: TwilioCreds, fetchImpl: FetchLike, numberSid: string, addressSid: string): Promise<void> {
  await call(creds, fetchImpl, "POST", `/IncomingPhoneNumbers/${encodeURIComponent(numberSid)}.json`, { EmergencyAddressSid: addressSid });
}
