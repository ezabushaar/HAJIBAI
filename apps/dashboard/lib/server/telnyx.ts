import "server-only";
import { ListUpdate } from "@livekit/protocol";
import { SipClient } from "livekit-server-sdk";
import {
  TELNYX_SIGNALING_IPS,
  addConnectionHost,
  connectionExists,
  connectionHosts,
  createLiveKitConnection,
  searchLocalNumbers,
  type TelnyxCreds,
} from "../core/telnyx";
import { byMemorable } from "../core/memorable";
import { trunkLiveKitHosts, type AvailableNumber, type FetchLike } from "../core/twilio";
import { adminDb } from "./admin-db";
import { config } from "./env";

// Telnyx as a second number carrier. The site sets up, by itself and once: a Telnyx SIP connection
// that sends calls to LiveKit, a LiveKit inbound trunk that takes calls only from Telnyx, and the
// dispatch rule that hands those calls to the receptionist. What it set up is kept in telnyx_setup.

export const telnyxFetch: FetchLike = (url, init) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(12_000) });

export type TelnyxSetup = { connection_id: string | null; livekit_trunk_id: string | null; sip_host: string | null; updated_at: string | null };

export function telnyxCreds(): TelnyxCreds | null {
  return config().telnyx;
}

export async function telnyxSetupRow(): Promise<TelnyxSetup | null> {
  if (!config().serviceKey) return null;
  const { data } = await adminDb().from("telnyx_setup").select("connection_id, livekit_trunk_id, sip_host, updated_at").eq("id", true).maybeSingle();
  return (data as TelnyxSetup | null) ?? null;
}

// Everything buying a Telnyx number needs, or null while Telnyx is not set up.
export async function telnyxReady(): Promise<{ creds: TelnyxCreds; connectionId: string; trunkId: string } | null> {
  const creds = telnyxCreds();
  if (!creds) return null;
  const row = await telnyxSetupRow().catch(() => null);
  if (!row?.connection_id || !row.livekit_trunk_id) return null;
  return { creds, connectionId: row.connection_id, trunkId: row.livekit_trunk_id };
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

// Safe to run any number of times: it reuses what exists and only adds what is missing.
export async function runTelnyxSetup(): Promise<{ ok: boolean; detail: string }> {
  const c = config();
  const creds = c.telnyx;
  if (!creds) return { ok: false, detail: "TELNYX_API_KEY is missing in Vercel." };
  if (!c.livekit) return { ok: false, detail: "The LiveKit settings are missing." };
  if (!c.serviceKey) return { ok: false, detail: "The server database key is missing." };
  const steps: string[] = [];
  try {
    // 1. LiveKit's SIP address: set by hand, or read from the Twilio trunk that already uses it.
    let host = c.livekitSipHost?.toLowerCase() ?? null;
    if (!host && c.twilio) host = (await trunkLiveKitHosts(c.twilio, telnyxFetch, c.twilio.trunkSid))[0] ?? null;
    if (!host || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.sip\.livekit\.cloud$/.test(host)) {
      return { ok: false, detail: "Could not find the LiveKit SIP address. Add LIVEKIT_SIP_HOST (it ends in .sip.livekit.cloud)." };
    }
    const row = await telnyxSetupRow();

    // 2. The Telnyx connection that sends calls to that address.
    let connectionId = row?.connection_id ?? null;
    if (connectionId && !(await connectionExists(creds, telnyxFetch, connectionId))) connectionId = null;
    if (!connectionId) {
      connectionId = await createLiveKitConnection(creds, telnyxFetch, "HAJIB LiveKit");
      steps.push("Telnyx connection created");
    } else steps.push("Telnyx connection ready");
    if (!(await connectionHosts(creds, telnyxFetch, connectionId)).includes(host)) {
      await addConnectionHost(creds, telnyxFetch, connectionId, host);
      steps.push("LiveKit address added to it");
    }
    await adminDb().from("telnyx_setup").upsert({ id: true, connection_id: connectionId, sip_host: host, updated_at: new Date().toISOString() });

    // 3. The LiveKit trunk that takes calls from Telnyx only.
    const lk = new SipClient(c.livekit.url, c.livekit.key, c.livekit.secret);
    let trunkId = row?.livekit_trunk_id ?? null;
    if (trunkId) {
      const found = (await lk.listSipInboundTrunk({ trunkIds: [trunkId] })).filter(Boolean);
      if (!found.some((t) => t?.sipTrunkId === trunkId)) trunkId = null;
    }
    if (!trunkId) {
      const main = (await lk.listSipInboundTrunk({ trunkIds: [c.livekit.inboundTrunkId] })).find((t) => t?.sipTrunkId === c.livekit!.inboundTrunkId);
      const trunk = await lk.createSipInboundTrunk("HAJIB Telnyx", [], {
        allowedAddresses: TELNYX_SIGNALING_IPS,
        krispEnabled: main?.krispEnabled ?? undefined,
      });
      trunkId = trunk.sipTrunkId;
      steps.push("LiveKit trunk for Telnyx created");
    } else steps.push("LiveKit trunk for Telnyx ready");
    await adminDb().from("telnyx_setup").upsert({ id: true, connection_id: connectionId, livekit_trunk_id: trunkId, sip_host: host, updated_at: new Date().toISOString() });

    // 4. The dispatch rule: a rule for all trunks already covers it; a rule limited to the Twilio
    // trunk gets the Telnyx trunk added.
    const covering = (await lk.listSipDispatchRule({ trunkIds: [trunkId] })).filter(Boolean);
    if (covering.length) steps.push("dispatch rule covers it");
    else {
      const rules = (await lk.listSipDispatchRule({ trunkIds: [c.livekit.inboundTrunkId] })).filter((r) => r && r.trunkIds.length > 0);
      if (!rules.length) return { ok: false, detail: `${steps.join(", ")}. No dispatch rule found for the Twilio trunk to copy.` };
      for (const r of rules) await lk.updateSipDispatchRuleFields(r!.sipDispatchRuleId, { trunkIds: new ListUpdate({ add: [trunkId] }) });
      steps.push(`added to ${rules.length} dispatch rule${rules.length === 1 ? "" : "s"}`);
    }
    return { ok: true, detail: `${steps.join(", ")}.` };
  } catch (e) {
    return { ok: false, detail: `${steps.length ? `${steps.join(", ")}. Then: ` : ""}${errText(e)}` };
  }
}

// Every number Telnyx has in an area code (up to 250), easiest to remember first. For the admin
// page. Needs only the key: looking costs nothing and changes nothing.
export async function browseTelnyxNumbers(areaCode: string): Promise<{ ok: true; numbers: AvailableNumber[] } | { ok: false; detail: string }> {
  const creds = telnyxCreds();
  if (!creds) return { ok: false, detail: "TELNYX_API_KEY is missing in Vercel." };
  try {
    const found = await searchLocalNumbers(creds, telnyxFetch, { areaCode }, 250);
    return { ok: true, numbers: byMemorable(found) };
  } catch (e) {
    return { ok: false, detail: errText(e) };
  }
}
