// Telnyx REST calls for numbers bought from Telnyx and the SIP connection that sends their calls to
// LiveKit. Pure: the key and fetch are passed in, so this file never reads the environment and can
// be tested without the network. Never log the key.
import { formatUs, isUsLocalE164 } from "./phone";
import { CarrierError, type AvailableNumber, type FetchLike } from "./twilio";

export type TelnyxCreds = { apiKey: string };

const BASE = "https://api.telnyx.com/v2";

// Telnyx's published SIP signaling addresses (https://sip.telnyx.com/voice.json, read 2026-12-25):
// US, Canada, Europe, Australia, Asia Pacific, Middle East. Only calls from these reach the
// LiveKit trunk for Telnyx numbers.
export const TELNYX_SIGNALING_IPS = [
  "192.76.120.10",
  "64.16.250.10",
  "192.76.120.31",
  "64.16.250.13",
  "185.246.41.140",
  "185.246.41.141",
  "103.115.244.145",
  "103.115.244.146",
  "103.115.244.158",
  "103.115.244.159",
  "185.246.42.128",
  "185.246.42.129",
];

// A number that costs more than this a month or up front is a premium number; it is not offered.
export const PRICE_CAP_USD = 2;

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});
const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");

async function call(creds: TelnyxCreds, fetchImpl: FetchLike, method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<Json> {
  const headers: Record<string, string> = { Authorization: `Bearer ${creds.apiKey}`, Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetchImpl(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json: Json = {};
  try {
    json = text ? obj(JSON.parse(text)) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const first = obj(Array.isArray(json.errors) ? json.errors[0] : null);
    const message = str(first.detail) || str(first.title) || `carrier request failed (${res.status})`;
    const code = Number(first.code);
    throw new CarrierError(message, res.status, Number.isFinite(code) ? code : null);
  }
  return json;
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

// Local numbers Telnyx has right now. Best effort is off, so a search for 317 returns only 317
// numbers, never a nearby area code dressed up as one. City and digit filters are done by Telnyx.
export async function searchLocalNumbers(
  creds: TelnyxCreds,
  fetchImpl: FetchLike,
  query: { areaCode?: string | null; state?: string | null; locality?: string | null; contains?: string | null; endsWith?: string | null },
  limit = 100,
): Promise<AvailableNumber[]> {
  return (await searchLocalNumbersWithTotal(creds, fetchImpl, query, limit)).numbers;
}

// The same search, plus how many numbers Telnyx says match in all (it may hold more than one
// search returns). total is null when Telnyx does not say.
export async function searchLocalNumbersWithTotal(
  creds: TelnyxCreds,
  fetchImpl: FetchLike,
  query: { areaCode?: string | null; state?: string | null; locality?: string | null; contains?: string | null; endsWith?: string | null },
  limit = 100,
): Promise<{ numbers: AvailableNumber[]; total: number | null }> {
  const p = new URLSearchParams();
  p.set("filter[country_code]", "US");
  p.set("filter[phone_number_type]", "local");
  p.set("filter[best_effort]", "false");
  p.set("filter[exclude_held_numbers]", "true");
  // Telnyx returns at most 500 numbers per search and has no next page.
  p.set("filter[limit]", String(Math.min(Math.max(limit, 1), 500)));
  if (query.areaCode) p.set("filter[national_destination_code]", query.areaCode);
  if (query.state) p.set("filter[administrative_area]", query.state);
  if (query.locality) p.set("filter[locality]", query.locality);
  if (query.contains) p.set("filter[phone_number][contains]", query.contains);
  if (query.endsWith) p.set("filter[phone_number][ends_with]", query.endsWith);
  const json = await call(creds, fetchImpl, "GET", `/available_phone_numbers?${p}`);
  const out: AvailableNumber[] = [];
  for (const raw of (Array.isArray(json.data) ? json.data : []).map(obj)) {
    const e164 = str(raw.phone_number);
    if (!isUsLocalE164(e164)) continue;
    if (raw.best_effort === true) continue;
    if (query.areaCode && !e164.startsWith(`+1${query.areaCode}`)) continue;
    const cost = obj(raw.cost_information);
    const monthly = Number(str(cost.monthly_cost) || "0");
    const upfront = Number(str(cost.upfront_cost) || "0");
    if (!(monthly <= PRICE_CAP_USD) || !(upfront <= PRICE_CAP_USD)) continue;
    const regions = (Array.isArray(raw.region_information) ? raw.region_information : []).map(obj);
    const place = regions.find((r) => r.region_type === "rate_center") ?? regions.find((r) => r.region_type === "location");
    const state = regions.find((r) => r.region_type === "state");
    out.push({
      e164,
      display: formatUs(e164),
      locality: place ? titleCase(str(place.region_name)) : "",
      region: state ? str(state.region_name) : "",
      carrier: "telnyx",
    });
  }
  const total = Number(obj(json.meta).total_results ?? obj(json.metadata).total_results);
  return { numbers: out, total: Number.isFinite(total) ? total : null };
}

export type TelnyxOwned = { sid: string; trunkSid: string | null };

// The number on this Telnyx account, with the connection it is on. Null when the account does not
// have it.
export async function findOwnedNumber(creds: TelnyxCreds, fetchImpl: FetchLike, e164: string): Promise<TelnyxOwned | null> {
  const p = new URLSearchParams({ "filter[phone_number]": e164.replace(/\D/g, "").slice(-10) });
  const json = await call(creds, fetchImpl, "GET", `/phone_numbers?${p}`);
  const hit = (Array.isArray(json.data) ? json.data : []).map(obj).find((n) => str(n.phone_number) === e164);
  if (!hit || !str(hit.id)) return null;
  return { sid: str(hit.id), trunkSid: str(hit.connection_id) || null };
}

// Buys the number on the LiveKit connection, so its calls go to LiveKit from the first ring. This
// spends money. Waits a few seconds for Telnyx to finish the order.
export async function buyNumber(
  creds: TelnyxCreds,
  fetchImpl: FetchLike,
  input: { e164: string; connectionId: string; reference: string },
  opts: { wait?: (ms: number) => Promise<void>; tries?: number } = {},
): Promise<{ sid: string }> {
  const created = obj(
    (await call(creds, fetchImpl, "POST", "/number_orders", {
      phone_numbers: [{ phone_number: input.e164 }],
      connection_id: input.connectionId,
      customer_reference: input.reference.slice(0, 64),
    })).data,
  );
  const orderId = str(created.id);
  if (!orderId) throw new CarrierError("carrier did not return an order id", 502, null);
  let status = str(created.status) || "pending";
  const wait = opts.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  for (let i = 0; status === "pending" && i < (opts.tries ?? 4); i++) {
    await wait(1200);
    status = str(obj((await call(creds, fetchImpl, "GET", `/number_orders/${encodeURIComponent(orderId)}`)).data).status) || "pending";
  }
  if (status === "failure") throw new CarrierError("the carrier could not complete the order", 409, null);
  const owned = await findOwnedNumber(creds, fetchImpl, input.e164);
  if (!owned) throw new CarrierError(status === "success" ? "the bought number was not found at the carrier" : "the order is still pending at the carrier", 504, null);
  return { sid: owned.sid };
}

// Moves a number onto the LiveKit connection.
export async function attachToConnection(creds: TelnyxCreds, fetchImpl: FetchLike, numberId: string, connectionId: string): Promise<void> {
  await call(creds, fetchImpl, "PATCH", `/phone_numbers/${encodeURIComponent(numberId)}`, { connection_id: connectionId });
}

// -- one-time setup: the SIP connection that sends calls to LiveKit ------------------------------

export async function connectionExists(creds: TelnyxCreds, fetchImpl: FetchLike, id: string): Promise<boolean> {
  try {
    const json = await call(creds, fetchImpl, "GET", `/fqdn_connections/${encodeURIComponent(id)}`);
    return !!str(obj(json.data).id);
  } catch (e) {
    if (e instanceof CarrierError && e.status === 404) return false;
    throw e;
  }
}

export async function createLiveKitConnection(creds: TelnyxCreds, fetchImpl: FetchLike, name: string): Promise<string> {
  const json = await call(creds, fetchImpl, "POST", "/fqdn_connections", {
    active: true,
    anchorsite_override: "Latency",
    connection_name: name,
    transport_protocol: "TCP",
    inbound: { ani_number_format: "+E.164", dnis_number_format: "+e164" },
  });
  const id = str(obj(json.data).id);
  if (!id) throw new CarrierError("carrier did not return a connection id", 502, null);
  return id;
}

export async function connectionHosts(creds: TelnyxCreds, fetchImpl: FetchLike, connectionId: string): Promise<string[]> {
  const p = new URLSearchParams({ "filter[connection_id]": connectionId });
  const json = await call(creds, fetchImpl, "GET", `/fqdns?${p}`);
  return (Array.isArray(json.data) ? json.data : []).map(obj).map((f) => str(f.fqdn).toLowerCase()).filter(Boolean);
}

export async function addConnectionHost(creds: TelnyxCreds, fetchImpl: FetchLike, connectionId: string, host: string): Promise<void> {
  await call(creds, fetchImpl, "POST", "/fqdns", { connection_id: connectionId, fqdn: host, port: 5060, dns_record_type: "a" });
}

// Outbound calls (transfers to staff, "Have Hajib call") from Telnyx numbers. Telnyx needs an
// outbound voice profile on the connection and digest credentials that LiveKit's outbound trunk
// sends (docs.livekit.io/telephony/start/providers/telnyx, read 2026-12-25). The profile allows US
// and Canada only and has a daily spending cap, so a fault can never run up a large bill.
export const OUTBOUND_DAILY_CAP_USD = "10.00";

export async function createOutboundProfile(creds: TelnyxCreds, fetchImpl: FetchLike, name: string): Promise<string> {
  const json = await call(creds, fetchImpl, "POST", "/outbound_voice_profiles", {
    name,
    traffic_type: "conversational",
    service_plan: "global",
    whitelisted_destinations: ["US", "CA"],
    daily_spend_limit: OUTBOUND_DAILY_CAP_USD,
    daily_spend_limit_enabled: true,
    enabled: true,
  });
  const id = str(obj(json.data).id);
  if (!id) throw new CarrierError("carrier did not return a voice profile id", 502, null);
  return id;
}

export async function outboundProfileExists(creds: TelnyxCreds, fetchImpl: FetchLike, id: string): Promise<boolean> {
  try {
    const json = await call(creds, fetchImpl, "GET", `/outbound_voice_profiles/${encodeURIComponent(id)}`);
    return str(obj(json.data).id) === id;
  } catch (e) {
    if (e instanceof CarrierError && e.status === 404) return false;
    throw e;
  }
}

// Turns on outbound calling for the connection: the voice profile and the credentials LiveKit
// signs its calls with. The password is passed through and never returned or logged.
export async function enableConnectionOutbound(
  creds: TelnyxCreds,
  fetchImpl: FetchLike,
  connectionId: string,
  profileId: string,
  userName: string,
  password: string,
): Promise<void> {
  await call(creds, fetchImpl, "PATCH", `/fqdn_connections/${encodeURIComponent(connectionId)}`, {
    user_name: userName,
    password,
    outbound: { outbound_voice_profile_id: profileId },
  });
}

// A user name and password for the connection, made from crypto randomness: letters and digits
// only, as SIP digest credentials are safest that way.
export function outboundCredentials(random: (n: number) => Uint8Array): { userName: string; password: string } {
  const abc = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  const pick = (n: number) => Array.from(random(n), (b) => abc[b % abc.length]).join("");
  return { userName: `hajib${pick(10).toLowerCase()}`, password: pick(32) };
}

// ---- 911 at Telnyx --------------------------------------------------------------------------

export type TelnyxEmergency = { enabled: boolean; addressId: string | null; status: string };

// Where the number stands for 911: disabled, provisioning, active, deprovisioning or provisioning-failed.
export async function telnyxEmergencyState(creds: TelnyxCreds, fetchImpl: FetchLike, numberId: string): Promise<TelnyxEmergency> {
  const json = await call(creds, fetchImpl, "GET", `/phone_numbers/${encodeURIComponent(numberId)}/voice`);
  const e = obj(obj(json.data).emergency);
  return { enabled: e.emergency_enabled === true, addressId: str(e.emergency_address_id) || null, status: str(e.emergency_status) || "disabled" };
}

export type TelnyxAddressInput = { business: string; street: string; detail?: string | null; city: string; region: string; postal: string; phone?: string };

// Saves the address at Telnyx, checked for 911 first. A bad address is refused with the field and
// Telnyx's suggested fix in the message, and nothing is saved. Free; the monthly 911 charge starts
// only when the address is put on a number.
export async function createTelnyxEmergencyAddress(creds: TelnyxCreds, fetchImpl: FetchLike, a: TelnyxAddressInput): Promise<string> {
  const body: Json = {
    first_name: "Front",
    last_name: "Desk",
    business_name: a.business.slice(0, 100) || "Business",
    street_address: a.street,
    locality: a.city,
    administrative_area: a.region,
    postal_code: a.postal,
    country_code: "US",
    validate_address: true,
  };
  if (a.detail) body.extended_address = a.detail;
  if (a.phone) body.phone_number = a.phone;
  try {
    const json = await call(creds, fetchImpl, "POST", "/addresses", body);
    const id = str(obj(json.data).id);
    if (!id) throw new CarrierError("Telnyx saved no address", 502, null);
    return id;
  } catch (e) {
    if (e instanceof CarrierError && e.status === 422) throw new CarrierError(`Telnyx could not find this address for 911: ${e.message}`, 422, e.code);
    throw e;
  }
}

// Puts the 911 address on the number. This starts Telnyx's monthly emergency charge for the number.
export async function enableTelnyxEmergency(creds: TelnyxCreds, fetchImpl: FetchLike, numberId: string, addressId: string): Promise<TelnyxEmergency> {
  const json = await call(creds, fetchImpl, "POST", `/phone_numbers/${encodeURIComponent(numberId)}/actions/enable_emergency`, {
    emergency_enabled: true,
    emergency_address_id: addressId,
  });
  const e = obj(obj(json.data).emergency);
  return { enabled: e.emergency_enabled === true, addressId: str(e.emergency_address_id) || addressId, status: str(e.emergency_status) || "provisioning" };
}

// Telnyx's 911 status in the words the site uses for every carrier.
export function telnyxE911Status(s: TelnyxEmergency, wantedAddress: string | null): "registered" | "pending" | "failed" | "none" {
  if (s.status === "provisioning-failed") return "failed";
  if (!s.enabled || (wantedAddress && s.addressId !== wantedAddress)) return "none";
  if (s.status === "active") return "registered";
  return "pending";
}

// ---- texts ------------------------------------------------------------------------------------

// One text from a Telnyx number. The number must be on a messaging profile that is registered for
// A2P 10DLC; until then Telnyx refuses it and the caller-text code records the refusal.
export async function sendTelnyxSms(creds: TelnyxCreds, fetchImpl: FetchLike, input: { from: string; to: string; text: string }): Promise<string> {
  const json = await call(creds, fetchImpl, "POST", "/messages", { from: input.from, to: input.to, text: input.text.slice(0, 1600) });
  const id = str(obj(json.data).id);
  if (!id) throw new CarrierError("Telnyx returned no message id", 502, null);
  return id;
}

// ---- porting -----------------------------------------------------------------------------------

// A draft porting order for numbers a business already owns. The draft costs nothing; the team then
// completes the end-user details and the letter of authorization in the Telnyx portal and confirms it.
export async function createPortingDraft(creds: TelnyxCreds, fetchImpl: FetchLike, numbers: string[], reference: string): Promise<{ id: string; status: string }> {
  const json = await call(creds, fetchImpl, "POST", "/porting_orders", { phone_numbers: numbers, customer_reference: reference.slice(0, 60) });
  const first = obj(Array.isArray(json.data) ? json.data[0] : json.data);
  const id = str(first.id);
  if (!id) throw new CarrierError("Telnyx returned no porting order", 502, null);
  return { id, status: str(obj(first.status).value) || "draft" };
}
