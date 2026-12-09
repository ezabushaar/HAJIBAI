import "server-only";
import { readTwilioUsage, type CostRate, type TwilioUsage } from "../core/costs";
import { usageRecords } from "../core/twilio";
import { adminDb } from "./admin-db";
import { config } from "./env";
import { stripe } from "./stripe";
import type { Loaded } from "./admin";

// Reads for the cost page. Twilio and Stripe are read from their APIs and cached for fifteen
// minutes; rates and usage come from the database. A source that fails says why, never a guess.
const TTL_MS = 15 * 60 * 1000;
const fail = (reason: string) => ({ ok: false as const, reason });
const cacheOf = <T,>() => new Map<string, { at: number; value: Loaded<T> }>();
const twilioCache = cacheOf<TwilioUsage>();
const feesCache = cacheOf<{ usd: number; transactions: number; otherCurrency: number }>();

async function cached<T>(map: Map<string, { at: number; value: Loaded<T> }>, key: string, load: () => Promise<Loaded<T>>): Promise<Loaded<T>> {
  const hit = map.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = await load();
  map.set(key, { at: Date.now(), value });
  return value;
}

export function loadTwilioUsage(offset: 0 | 1): Promise<Loaded<TwilioUsage>> {
  const creds = config().twilioBilling;
  if (!creds) return Promise.resolve(fail("The Twilio account and key are not set."));
  return cached(twilioCache, String(offset), async () => {
    try {
      const records = await usageRecords(creds, fetch, offset === 0 ? "ThisMonth" : "LastMonth");
      return { ok: true, data: readTwilioUsage(records) };
    } catch (e) {
      return fail(e instanceof Error ? `Twilio: ${e.message}` : "Twilio could not be read.");
    }
  });
}

const MAX_TRANSACTIONS = 20000;

// Every Stripe fee on the account in the month, in US dollars. Fees in other currencies are counted, not converted.
export function loadStripeFees(fromIso: string, toIso: string): Promise<Loaded<{ usd: number; transactions: number; otherCurrency: number }>> {
  const s = stripe();
  if (!s) return Promise.resolve(fail("The Stripe secret key is not set."));
  return cached(feesCache, fromIso, async () => {
    try {
      let cents = 0;
      let transactions = 0;
      let otherCurrency = 0;
      const created = { gte: Math.floor(Date.parse(fromIso) / 1000), lt: Math.floor(Date.parse(toIso) / 1000) };
      for await (const t of s.balanceTransactions.list({ created, limit: 100 })) {
        transactions += 1;
        if (transactions > MAX_TRANSACTIONS) throw new Error(`more than ${MAX_TRANSACTIONS} transactions, not counted`);
        if (!t.fee) continue;
        if (t.currency.toLowerCase() !== "usd") otherCurrency += 1;
        else cents += t.fee;
      }
      return { ok: true, data: { usd: cents / 100, transactions, otherCurrency } };
    } catch (e) {
      return fail(e instanceof Error ? `Stripe: ${e.message}` : "Stripe could not be read.");
    }
  });
}

export async function loadCostRates(): Promise<Loaded<CostRate[]>> {
  const { data, error } = await adminDb().from("platform_costs").select("id, label, provider, kind, amount_usd").order("position");
  if (error) return fail("The cost rates could not be read. Has the platform costs migration run?");
  return {
    ok: true,
    data: (data ?? []).map((r) => ({ id: r.id, label: r.label, provider: r.provider, kind: r.kind, amountUsd: Number(r.amount_usd) })),
  };
}

export type OrgUsage = { organizationId: string; calls: number; seconds: number };
export async function loadUsageBetween(fromIso: string, toIso: string): Promise<Loaded<OrgUsage[]>> {
  const { data, error } = await adminDb().rpc("admin_usage_between", { p_from: fromIso, p_to: toIso });
  if (error) return fail("Usage could not be read. Has the platform costs migration run?");
  return {
    ok: true,
    data: ((data ?? []) as Array<{ organization_id: string; calls: number; seconds: number | string }>).map((r) => ({
      organizationId: r.organization_id,
      calls: Number(r.calls),
      seconds: Number(r.seconds),
    })),
  };
}
