import "server-only";
import { overlaysOf, stateOf } from "@/lib/core/area-codes";
import { ListUpdate } from "@livekit/protocol";
import { SipClient } from "livekit-server-sdk";
import type { Carrier, ProvisionDeps, SipWiring } from "../core/provisioning";
import {
  attachToTrunk,
  buyNumber,
  findOwnedNumber,
  searchLocalNumbers,
  type AvailableNumber,
  type FetchLike,
} from "../core/twilio";
import { adminDb } from "./admin-db";
import { config, integrationStatus } from "./env";
import { orderStore } from "./stores";

const timedFetch: FetchLike = (url, init) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(12_000) });

export function numberSetupReady(): boolean {
  return integrationStatus().numberSetupReady;
}

export function numberSearchReady(): boolean {
  return !!config().twilio;
}

// Searches the asked area code first. When it has no numbers (busy codes like 317 often do not),
// it tries the codes that share the same place, then the whole state, so the page is rarely empty.
export async function searchNumbers(query: { areaCode: string | null; state: string | null }): Promise<AvailableNumber[]> {
  const t = config().twilio;
  if (!t) return [];
  const first = await searchLocalNumbers(t, timedFetch, query, 12);
  if (first.length || !query.areaCode) return first;
  for (const code of overlaysOf(query.areaCode)) {
    const next = await searchLocalNumbers(t, timedFetch, { areaCode: code, state: query.state }, 12);
    if (next.length) return next;
  }
  const state = query.state ?? stateOf(query.areaCode);
  return state ? searchLocalNumbers(t, timedFetch, { areaCode: null, state }, 12) : [];
}

// Everything the provisioning flow needs, or null when the platform is not set up for it.
export function provisionDeps(): ProvisionDeps | null {
  const c = config();
  if (!c.twilio || !c.livekit || !c.serviceKey) return null;
  const t = c.twilio;
  const lk = c.livekit;
  const carrier: Carrier = {
    buy: (e164, friendlyName) => buyNumber(t, timedFetch, { e164, trunkSid: t.trunkSid, friendlyName }),
    findOwned: (e164) => findOwnedNumber(t, timedFetch, e164),
    attachToTrunk: (numberSid) => attachToTrunk(t, timedFetch, numberSid, t.trunkSid),
  };
  const sip: SipWiring = {
    async addNumber(e164) {
      const client = new SipClient(lk.url, lk.key, lk.secret);
      // "add" appends without duplicates, so repeating this call is harmless.
      await client.updateSipInboundTrunkFields(lk.inboundTrunkId, { numbers: new ListUpdate({ add: [e164] }) });
    },
  };
  return {
    enabled: c.provisioningEnabled,
    maxPlatformNumbers: c.maxPlatformNumbers,
    maxPerOrganization: Math.max(1, Number(process.env.MAX_NUMBERS_PER_ORG ?? "10") || 10),
    store: orderStore(adminDb()),
    carrier,
    sip,
    now: () => new Date(),
  };
}
