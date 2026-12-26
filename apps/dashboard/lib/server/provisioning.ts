import "server-only";
import { overlaysOf, stateOf } from "@/lib/core/area-codes";
import { ListUpdate } from "@livekit/protocol";
import { SipClient } from "livekit-server-sdk";
import { refine, SHOW_AT_DEPTH, telnyxPlan, type NumberSearch } from "../core/number-search";
import type { Carrier, ProvisionDeps, SipWiring } from "../core/provisioning";
import * as telnyx from "../core/telnyx";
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
import { addNumberToTelnyxOutbound, telnyxFetch, telnyxReady } from "./telnyx";

const timedFetch: FetchLike = (url, init) =>
  fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(12_000) });

export function numberSetupReady(): boolean {
  return integrationStatus().numberSetupReady;
}

export function numberSearchReady(): boolean {
  return !!config().twilio;
}

// Runs a few searches at a time, keeping what came back; a search that fails is skipped.
async function runAll<T>(jobs: Array<() => Promise<T[]>>, atOnce = 6): Promise<{ found: T[]; full: boolean[] }> {
  const found: T[] = [];
  const full: boolean[] = [];
  for (let i = 0; i < jobs.length; i += atOnce) {
    const batch = await Promise.allSettled(jobs.slice(i, i + atOnce).map((j) => j()));
    for (const r of batch) {
      if (r.status === "fulfilled") found.push(...r.value);
      full.push(r.status === "fulfilled");
    }
  }
  return { found, full };
}

export type NumberResults = { numbers: AvailableNumber[]; more: boolean; carrier: "telnyx" | "twilio" | null };

// For the admin page: every number both carriers have for a search, easiest first, with how many
// Telnyx says it has in all. Looking costs nothing and changes nothing.
export async function browseAllNumbers(query: NumberSearch): Promise<{
  numbers: AvailableNumber[];
  telnyxTotal: number | null;
  telnyxShown: number;
  twilioShown: number;
  more: boolean;
  errors: string[];
}> {
  const c = config();
  const depth = query.depth ?? 0;
  const errors: string[] = [];
  let telnyxFound: AvailableNumber[] = [];
  let telnyxTotal: number | null = null;
  if (c.telnyx) {
    const plan = telnyxPlan({ ...query, depth: depth === 0 ? 1 : depth });
    const totals: Array<number | null> = [];
    const { found } = await runAll(
      plan.map((q, i) => async () => {
        try {
          const r = await telnyx.searchLocalNumbersWithTotal(c.telnyx!, telnyxFetch, q, q.limit);
          if (i === 0) totals.push(r.total);
          return r.numbers;
        } catch (e) {
          errors.push(`Telnyx: ${e instanceof Error ? e.message : "search failed"}`);
          return [];
        }
      }),
    );
    telnyxFound = refine(found, query);
    telnyxTotal = totals[0] ?? null;
  } else errors.push("Telnyx: TELNYX_API_KEY is missing.");
  let twilioFound: AvailableNumber[] = [];
  if (c.twilio && query.areaCode) {
    try {
      const raw = await searchLocalNumbers(c.twilio, timedFetch, { areaCode: query.areaCode, state: query.state, locality: query.city ?? null, contains: query.contains ?? null }, 50);
      twilioFound = refine(raw.map((n) => ({ ...n, carrier: "twilio" as const })), query);
    } catch (e) {
      errors.push(`Twilio: ${e instanceof Error ? e.message : "search failed"}`);
    }
  }
  const numbers = refine([...telnyxFound, ...twilioFound], query);
  return {
    numbers,
    telnyxTotal,
    telnyxShown: telnyxFound.length,
    twilioShown: twilioFound.length,
    more: depth < 2 && telnyxTotal !== null && telnyxTotal > telnyxFound.length,
    errors,
  };
}

// Telnyx first: cheaper, and it still has 317 numbers. It takes a city, a kind of easy number and
// digits to contain, and "show more" searches wider. The easiest numbers to remember come first.
// Twilio is the back-up: the asked area code, then the codes that share the same place, then the
// whole state, so the page is rarely empty. With only a ZIP code (from the business address) it
// searches near that ZIP. Each search logs how many numbers came back (no credentials).
export async function searchNumbers(query: NumberSearch): Promise<NumberResults> {
  const depth = query.depth ?? 0;
  const show = SHOW_AT_DEPTH[depth];
  if (query.areaCode || query.city) {
    const tx = await telnyxReady().catch(() => null);
    if (tx) {
      const plan = telnyxPlan(query);
      const { found, full } = await runAll(
        plan.map((q) => () => telnyx.searchLocalNumbers(tx.creds, telnyxFetch, q, q.limit)),
      );
      const ranked = refine(found, query);
      console.info("number search", JSON.stringify({ carrier: "telnyx", areaCode: query.areaCode, city: query.city ?? null, pattern: query.pattern ?? null, depth, searches: plan.length, failed: full.filter((ok) => !ok).length, found: ranked.length }));
      if (ranked.length) return { numbers: ranked.slice(0, show), more: depth < 2 && (ranked.length > show || found.length >= plan[0]!.limit), carrier: "telnyx" };
    }
  }
  const t = config().twilio;
  if (!t) return { numbers: [], more: false, carrier: null };
  const filtered = !!(query.city || query.pattern || query.contains);
  const run = async (q: { areaCode?: string | null; state?: string | null; postalCode?: string | null }) => {
    const found = await searchLocalNumbers(t, timedFetch, { ...q, locality: query.city ?? null, contains: query.contains ?? null }, filtered ? 50 : 12);
    console.info("number search", JSON.stringify({ ...q, found: found.length }));
    return refine(found, { ...query, areaCode: q.areaCode ?? null });
  };
  const done = (list: AvailableNumber[]): NumberResults => ({ numbers: list.slice(0, show), more: depth < 2 && list.length > show, carrier: "twilio" });
  if (query.postalCode && !query.areaCode) {
    const near = await run({ postalCode: query.postalCode });
    if (near.length) return done(near);
  }
  if (query.areaCode) {
    const first = await run({ areaCode: query.areaCode, state: query.state });
    if (first.length) return done(first);
    for (const code of overlaysOf(query.areaCode)) {
      const next = await run({ areaCode: code, state: query.state });
      if (next.length) return done(next);
    }
  }
  const state = query.state ?? (query.areaCode ? stateOf(query.areaCode) : null);
  return done(state ? await run({ state }) : []);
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
  // Telnyx numbers: bought on the LiveKit connection; the ids come from telnyx_setup when used.
  const telnyxCarrier: Carrier | undefined = c.telnyx
    ? {
        async buy(e164, friendlyName) {
          const tx = await telnyxReady();
          if (!tx) throw new Error("Telnyx is not set up");
          return telnyx.buyNumber(tx.creds, telnyxFetch, { e164, connectionId: tx.connectionId, reference: friendlyName });
        },
        async findOwned(e164) {
          const tx = await telnyxReady();
          if (!tx) return null;
          const owned = await telnyx.findOwnedNumber(tx.creds, telnyxFetch, e164);
          // A number on another connection does not reach LiveKit: report it as not on the trunk.
          return owned ? { sid: owned.sid, trunkSid: owned.trunkSid === tx.connectionId ? owned.trunkSid : null } : null;
        },
        async attachToTrunk(numberSid) {
          const tx = await telnyxReady();
          if (!tx) throw new Error("Telnyx is not set up");
          await telnyx.attachToConnection(tx.creds, telnyxFetch, numberSid, tx.connectionId);
        },
      }
    : undefined;
  const sip: SipWiring = {
    async addNumber(e164, carrier) {
      const client = new SipClient(lk.url, lk.key, lk.secret);
      let trunkId = lk.inboundTrunkId;
      if (carrier === "telnyx") {
        const tx = await telnyxReady();
        if (!tx) throw new Error("Telnyx is not set up");
        trunkId = tx.trunkId;
      }
      // "add" appends without duplicates, so repeating this call is harmless.
      await client.updateSipInboundTrunkFields(trunkId, { numbers: new ListUpdate({ add: [e164] }) });
      // Telnyx numbers also go on the outbound trunk, once there is one, so transfers and
      // outbound calls can show them. Best effort: the number already answers calls.
      if (carrier === "telnyx") await addNumberToTelnyxOutbound(e164).catch((e) => console.warn("outbound trunk number add failed", String(e).slice(0, 120)));
    },
  };
  return {
    enabled: c.provisioningEnabled,
    maxPlatformNumbers: c.maxPlatformNumbers,
    maxPerOrganization: Math.max(1, Number(process.env.MAX_NUMBERS_PER_ORG ?? "10") || 10),
    store: orderStore(adminDb()),
    carrier,
    carriers: telnyxCarrier ? { telnyx: telnyxCarrier } : {},
    sip,
    now: () => new Date(),
  };
}
