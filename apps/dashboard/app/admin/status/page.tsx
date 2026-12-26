import type { Metadata } from "next";
import Link from "next/link";
import { btn, btnQuiet, link, panel } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { integrationStatus } from "@/lib/server/env";
import { PlanAllowances } from "@/components/admin/plan-allowances";
import { loadPlanAllowances } from "@/lib/server/admin-usage";
import { stripe } from "@/lib/server/stripe";
import { runStripeSetup } from "@/lib/server/stripe-setup";
import { telnyxSetupRow } from "@/lib/server/telnyx";
import { browseAllNumbers } from "@/lib/server/provisioning";
import { memorableTags } from "@/lib/core/memorable";
import { parseCity, parseContains, parseDepth, parsePattern } from "@/lib/core/number-search";
import { connectTelnyx, connectTelnyxOutbound, replaceMainNumber } from "@/app/actions/telnyx";
import { isUsLocalE164 } from "@/lib/core/phone";
import { SubmitButton } from "@/components/submit-button";

export const metadata: Metadata = { title: "Platform status" };

const TAG_TEXT = { repeat: "Repeats", sequence: "Sequence", ending: "Ends in", pair: "Pair", mirror: "Mirror" } as const;
export const dynamic = "force-dynamic";

// Which integrations are configured (yes or no, never a value) and number orders that need a look.
export default async function PlatformStatus({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const s = integrationStatus();
  const allowances = await loadPlanAllowances();
  const stripeSetup = s.stripeKey && s.serverDatabase ? await runStripeSetup(stripe()) : null;
  const telnyx = s.serverDatabase ? await telnyxSetupRow().catch(() => null) : null;
  const telnyxConnected = !!(telnyx?.connection_id && telnyx.livekit_trunk_id);
  const telnyxMsg = typeof sp.telnyx_detail === "string" ? sp.telnyx_detail : null;
  // Browse Telnyx numbers and give one to a business (replacing its main number).
  const txArea = typeof sp.tx_area === "string" && /^[2-9]\d{2}$/.test(sp.tx_area) ? sp.tx_area : null;
  const txPick = typeof sp.tx_pick === "string" && isUsLocalE164(sp.tx_pick) ? sp.tx_pick : null;
  const txMsg = typeof sp.tx_detail === "string" ? sp.tx_detail : null;
  const txCity = parseCity(typeof sp.tx_city === "string" ? sp.tx_city : undefined);
  const txPattern = parsePattern(typeof sp.tx_pattern === "string" ? sp.tx_pattern : undefined);
  const txContains = parseContains(typeof sp.tx_contains === "string" ? sp.tx_contains : undefined);
  const txDepth = parseDepth(typeof sp.tx_more === "string" ? sp.tx_more : undefined);
  const txVia = sp.tx_via === "twilio" ? "twilio" : "telnyx";
  const txQuery = new URLSearchParams({
    ...(txArea ? { tx_area: txArea } : {}),
    ...(txCity ? { tx_city: txCity } : {}),
    ...(txPattern ? { tx_pattern: txPattern } : {}),
    ...(txContains ? { tx_contains: txContains } : {}),
    ...(txDepth ? { tx_more: String(txDepth) } : {}),
  }).toString();
  const txList = s.telnyxKey && txArea && !txPick
    ? await browseAllNumbers({ areaCode: txArea, state: null, city: txCity, pattern: txPattern, contains: txContains, depth: txDepth })
    : null;
  const txOrgs = txPick && s.serverDatabase
    ? ((await adminDb().from("organizations").select("id, name").order("name").limit(500)).data ?? [])
    : [];
  const checks: Array<[string, boolean, string]> = [
    ["Server database key", s.serverDatabase, "SUPABASE_SERVICE_ROLE_KEY. Needed by billing, number setup and the admin panel."],
    ["Stripe secret key", s.stripeKey, `HAJIB_STRIPE_SECRET_KEY (from the Vercel Stripe integration) or STRIPE_SECRET_KEY. Also used to read MRR.${s.stripeMode ? ` Current mode: ${s.stripeMode}.` : ""}`],
    ["Stripe plans and webhook", !!stripeSetup?.ok, stripeSetup ? `Set up automatically (${stripeSetup.mode} mode): ${stripeSetup.detail}` : "Needs the Stripe key and the server database key."],
    ["Twilio", s.carrier, "TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_TRUNK_SID."],
    ["LiveKit", s.voicePlatform, "LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_INBOUND_TRUNK_ID."],
    ["Telnyx key", s.telnyxKey, "TELNYX_API_KEY. New numbers are searched on Telnyx first; Twilio is the back-up."],
    ["Telnyx outbound (transfers)", !!telnyx?.livekit_outbound_trunk_id, telnyx?.livekit_outbound_trunk_id ? "Transfers and outbound calls from Telnyx numbers show the business number." : "Off: transfers from Telnyx numbers go out over Twilio and show the Twilio number. Press Turn on Telnyx outbound below."],
    ["Telnyx connected to LiveKit", telnyxConnected, telnyxConnected ? `Calls to Telnyx numbers go to LiveKit${telnyx?.updated_at ? ` (set up ${telnyx.updated_at.slice(0, 10)})` : ""}.` : "Press Connect Telnyx below once the key is in."],
    ["Voice service marked live", s.voiceServiceLive, "VOICE_SERVICE_LIVE=1 once the voice agent is deployed and a real test call was answered. Until then customers are told that calls are not answered yet."],
    ["Live transfer marked on", s.transferLive, "TRANSFER_LIVE=1 once the voice agent has ALLOW_REAL_OUTBOUND=true and LIVEKIT_SIP_OUTBOUND_TRUNK_ID, and a real test transfer reached a person. Until then customers are told transfer is switched off."],
    ["Outbound calls", s.outboundCalls, "ALLOW_REAL_OUTBOUND=true and LIVEKIT_SIP_OUTBOUND_TRUNK_ID on this site (and the same on the voice agent for AI calls). Until both are set, the dialer and Have Hajib call record every attempt as not dialed. See docs/outbound-calls.md."],
    ["Number buying switch", s.provisioningSwitch, `PROVISIONING_ENABLED=1 lets paying customers buy numbers on your Twilio account. Cap: ${s.maxPlatformNumbers} numbers (MAX_PLATFORM_NUMBERS).`],
  ];

  let orders: Array<{ id: string; organization_id: string; e164: string; status: string; error: string | null; updated_at: string }> = [];
  const orgName = new Map<string, string>();
  let loadError: string | null = null;
  if (s.serverDatabase) {
    const db = adminDb();
    const ord = await db
      .from("number_orders")
      .select("id, organization_id, e164, status, error, updated_at")
      .in("status", ["pending", "purchased", "failed"])
      .order("updated_at", { ascending: false })
      .limit(50);
    if (ord.error) loadError = ord.error.message;
    orders = ord.data ?? [];
    const ids = [...new Set(orders.map((o) => o.organization_id))];
    if (ids.length) {
      const names = await db.from("organizations").select("id, name").in("id", ids);
      for (const o of names.data ?? []) orgName.set(o.id, o.name);
    }
  }

  return (
    <main className="space-y-10">
      <div>
        <h1 className="text-[1.875rem] font-medium leading-tight tracking-[-0.035em] sm:text-[2.25rem]">Platform status</h1>
        <p className="mt-1 text-sm text-neutral-600">Settings are shown as present or missing, never their values.</p>
      </div>

      <section>
        <h2 className="text-lg font-semibold">Integrations</h2>
        <ul className={`${panel} mt-3 divide-y divide-neutral-200 text-sm`}>
          {checks.map(([name, ok, help]) => (
            <li key={name} className="grid gap-1 p-3 sm:grid-cols-[14rem_6rem_1fr]">
              <span className="font-medium">{name}</span>
              <span className={ok ? "text-success-text" : "text-danger-text"}>{ok ? "Set" : "Missing"}</span>
              <span className="text-neutral-600">{help}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-neutral-600">
          Billing is {s.billingReady ? "open" : "closed"}. Automatic number setup is {s.numberSetupReady ? "open" : "closed"}.
        </p>
      </section>

      <section id="telnyx">
        <h2 className="text-lg font-semibold">Telnyx</h2>
        <p className="mt-1 max-w-2xl text-sm text-neutral-600">
          Connect Telnyx sets up, once: a Telnyx SIP connection to LiveKit, a LiveKit trunk that takes calls only from Telnyx, and the dispatch rule. It changes the Telnyx account and the LiveKit project, and buys nothing. Safe to press again.
        </p>
        {telnyxMsg ? (
          <p className={`mt-2 text-sm ${sp.telnyx === "ok" ? "text-success-text" : "text-danger-text"}`}>{telnyxMsg}</p>
        ) : null}
        <form action={connectTelnyx} className="mt-3">
          <SubmitButton className={btn} pendingText="Connecting...">
            {telnyxConnected ? "Check Telnyx again" : "Connect Telnyx"}
          </SubmitButton>
        </form>
        {telnyxConnected ? (
          <form action={connectTelnyxOutbound} className="mt-3 space-y-2">
            <p className="text-sm text-slate">
              Outbound lets Hamza put callers through to staff from Telnyx numbers, showing the business number. It makes a Telnyx outbound profile (US and Canada only, $10 a day spending cap) and a LiveKit outbound trunk. Calls then cost Telnyx&apos;s per-minute rate. Buys no number. Safe to press again.
            </p>
            <SubmitButton className={btnQuiet} pendingText="Turning on...">
              {telnyx?.livekit_outbound_trunk_id ? "Check Telnyx outbound again" : "Turn on Telnyx outbound"}
            </SubmitButton>
          </form>
        ) : null}

        {s.telnyxKey ? (
          <div className="mt-6 space-y-3">
            <h3 className="font-semibold">Find a number</h3>
            <p className="max-w-2xl text-sm text-neutral-600">
              Every number Telnyx and Twilio have for the search, easiest to remember first. Only normal-price numbers are shown.{telnyxConnected ? "" : " Press Connect Telnyx above before buying a Telnyx number."}
            </p>
            {txMsg ? <p className={`text-sm ${sp.tx === "ok" ? "text-success-text" : "text-danger-text"}`}>{txMsg}</p> : null}
            {txPick && (txVia === "twilio" || telnyxConnected) ? (
              <form id="pick" action={replaceMainNumber} className={`${panel} scroll-mt-4 space-y-3 p-4`}>
                <p className="text-sm text-neutral-600">Make this the business&apos;s main number</p>
                <p className="font-mono text-2xl font-medium tabular-nums" dir="ltr">{formatPhone(txPick)}</p>
                <input type="hidden" name="e164" value={txPick} />
                <input type="hidden" name="via" value={txVia} />
                <label className="block text-sm">
                  <span className="block font-medium">Business</span>
                  <select name="org" required className="mt-1 w-full max-w-md rounded-md border border-neutral-300 px-3 py-2">
                    <option value="">Choose</option>
                    {txOrgs.map((o) => <option key={o.id as string} value={o.id as string}>{o.name as string}</option>)}
                  </select>
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="confirm" value="yes" className="mt-1" />
                  <span>Buy this number from {txVia === "twilio" ? "Twilio (about $1.15 a month)" : "Telnyx (about $1 a month)"} and make it this business&apos;s main number. Its old main number stops answering for it.</span>
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <SubmitButton className={btn} pendingText="Buying and connecting...">Buy and switch</SubmitButton>
                  <a className={link} href={`/admin/status?${txQuery}#telnyx`}>Back to the list</a>
                </div>
              </form>
            ) : null}
            <form method="get" action="/admin/status#telnyx" className="flex flex-wrap items-end gap-2">
              <label className="text-sm">
                <span className="block font-medium">Area code</span>
                <input name="tx_area" defaultValue={txArea ?? "317"} inputMode="numeric" maxLength={3} className="mt-1 w-24 rounded-md border border-neutral-300 px-3 py-2" />
              </label>
              <label className="text-sm">
                <span className="block font-medium">City</span>
                <input name="tx_city" defaultValue={txCity ?? ""} placeholder="Indianapolis" maxLength={40} className="mt-1 w-40 rounded-md border border-neutral-300 px-3 py-2" />
              </label>
              <label className="text-sm">
                <span className="block font-medium">Easy to remember</span>
                <select name="tx_pattern" defaultValue={txPattern ?? ""} className="mt-1 w-52 rounded-md border border-neutral-300 px-3 py-2">
                  <option value="">Any number</option>
                  <option value="repeat">Repeating digits (777)</option>
                  <option value="sequence">Sequences (1234)</option>
                  <option value="ending">Memorable endings (7000)</option>
                </select>
              </label>
              <label className="text-sm">
                <span className="block font-medium">Contains</span>
                <input name="tx_contains" defaultValue={txContains ?? ""} placeholder="7000" inputMode="numeric" maxLength={7} className="mt-1 w-28 rounded-md border border-neutral-300 px-3 py-2" />
              </label>
              <button className={btn}>Show numbers</button>
            </form>
            {txList?.errors.length ? <p className="text-sm text-danger-text">{txList.errors.join(" ")}</p> : null}
            {txList ? (
              <p className="text-sm text-neutral-600">
                {txList.numbers.length} numbers shown: {txList.telnyxShown} from Telnyx
                {txList.telnyxTotal !== null ? ` (Telnyx says it has ${txList.telnyxTotal} for this search)` : ""}, {txList.twilioShown} from Twilio.
              </p>
            ) : null}
            {txList && txList.numbers.length ? (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {txList.numbers.map((n) => {
                  const via = n.carrier === "twilio" ? "twilio" : "telnyx";
                  return (
                    <li key={n.e164} className={`${panel} flex items-center justify-between gap-3 p-3`}>
                      <span>
                        <span className="block font-mono text-lg font-medium tabular-nums" dir="ltr">{n.display}</span>
                        <span className="text-xs text-neutral-600">{[n.locality, n.region, via === "twilio" ? "Twilio" : "Telnyx"].filter(Boolean).join(", ")}</span>
                        {memorableTags(n.e164).length ? (
                          <span className="mt-1 flex flex-wrap gap-1">
                            {memorableTags(n.e164).slice(0, 3).map((tag) => (
                              <span key={`${tag.tag}${tag.digits}`} className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800">
                                {TAG_TEXT[tag.tag]} {tag.digits}
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </span>
                      {via === "twilio" || telnyxConnected ? (
                        <a className={`${btn} px-3 py-1.5 text-sm`} href={`/admin/status?${txQuery}&tx_pick=${encodeURIComponent(n.e164)}&tx_via=${via}#pick`}>Pick</a>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {txList?.more ? (
              <Link className={link} href={`/admin/status?${txQuery}&tx_more=${Math.min(txDepth + 1, 2)}#telnyx`}>Search wider for more numbers</Link>
            ) : null}
          </div>
        ) : null}
      </section>

      <PlanAllowances res={allowances} done={sp.done} error={sp.error} />

      <section>
        <h2 className="text-lg font-semibold">Number orders to look at</h2>
        <p className="mt-1 text-sm text-neutral-600">&quot;purchased&quot; means the number is bought on Twilio but not connected yet. The customer can retry from their Phone number page.</p>
        {loadError ? <p className="mt-2 text-sm text-danger-text">Could not load: {loadError}</p> : null}
        {!s.serverDatabase ? <p className="mt-2 text-sm text-neutral-600">Add the server database key to see number orders.</p> : null}
        {s.serverDatabase && !loadError && !orders.length ? <p className="mt-2 text-sm text-neutral-600">Nothing waiting.</p> : null}
        {orders.length ? (
          <ul className={`${panel} mt-3 divide-y divide-neutral-200 text-sm`}>
            {orders.map((o) => (
              <li key={o.id} className="p-3">
                <span className="font-medium">{formatPhone(o.e164)}</span> for{" "}
                <Link className={link} href={`/admin/orgs/${o.organization_id}`}>{orgName.get(o.organization_id) ?? o.organization_id}</Link>: {o.status}
                {o.error ? <span className="text-neutral-600"> ({o.error})</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </main>
  );
}
