import type { Metadata } from "next";
import Link from "next/link";
import { link, panel } from "@/components/ui";
import { ago, beatState } from "@/lib/core/heartbeat";
import { formatPhone } from "@/lib/core/phone";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { integrationStatus } from "@/lib/server/env";
import { card } from "@/components/admin/kit";
import { PlanAllowances } from "@/components/admin/plan-allowances";
import { loadPlanAllowances } from "@/lib/server/admin-usage";

export const metadata: Metadata = { title: "Platform status" };
export const dynamic = "force-dynamic";

// Which integrations are configured (yes or no, never a value) and number orders that need a look.
export default async function PlatformStatus({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const s = integrationStatus();
  const allowances = await loadPlanAllowances();
  const checks: Array<[string, boolean, string]> = [
    ["Server database key", s.serverDatabase, "SUPABASE_SERVICE_ROLE_KEY. Needed by billing, number setup and the admin panel."],
    ["Stripe secret key", s.stripeKey, `STRIPE_SECRET_KEY. Also used to read MRR.${s.stripeMode ? ` Current mode: ${s.stripeMode}.` : ""}`],
    ["Stripe price", s.stripePrice, "STRIPE_PRICE_ID. The monthly plan customers subscribe to."],
    ["Stripe webhook secret", s.stripeWebhook, "STRIPE_WEBHOOK_SECRET. Endpoint: /api/stripe/webhook"],
    ["Twilio", s.carrier, "TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_TRUNK_SID."],
    ["LiveKit", s.voicePlatform, "LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_INBOUND_TRUNK_ID."],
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

  // When each part last worked. Three come from heartbeats the server writes; three are read
  // from the newest row each part leaves behind.
  type Seen = { name: string; okAt: string | null; failAt: string | null; note: string | null; how: string };
  const seen: Seen[] = [];
  if (s.serverDatabase) {
    const db = adminDb();
    const [beats, call, stripeEvent, site] = await Promise.all([
      db.from("platform_heartbeats").select("name, ok_at, fail_at, note"),
      db.from("calls").select("started_at").order("started_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("stripe_events").select("received_at").order("received_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("knowledge_sources").select("checked_at").not("checked_at", "is", null).order("checked_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const beat = new Map((beats.data ?? []).map((b) => [b.name as string, b]));
    const fromBeat = (key: string, name: string, how: string): Seen => {
      const b = beat.get(key);
      return { name, okAt: (b?.ok_at as string) ?? null, failAt: (b?.fail_at as string) ?? null, note: (b?.note as string) ?? null, how };
    };
    seen.push(
      fromBeat("email", "Email", "Last email sent, or refused by the mail server."),
      fromBeat("daily_job", "Daily job", "Clean-up, website re-reads and digests, once a day."),
      fromBeat("stripe_webhook", "Stripe webhook", "Last event processed, or failed to process."),
      { name: "Voice calls", okAt: (call.data?.started_at as string) ?? null, failAt: null, note: null, how: "Newest call recorded by the voice agent." },
      { name: "Stripe events stored", okAt: (stripeEvent.data?.received_at as string) ?? null, failAt: null, note: null, how: "Newest Stripe event saved." },
      { name: "Website reads", okAt: (site.data?.checked_at as string) ?? null, failAt: null, note: null, how: "Newest website re-read by the daily job." },
    );
  }

  return (
    <main className="space-y-10">
      <div>
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">Platform status</h1>
        <p className="mt-1 text-sm text-neutral-600">Settings are shown as present or missing, never their values.</p>
      </div>

      <section>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Integrations</h2>
        <ul className={`${card} mt-3 divide-y divide-neutral-100 text-sm`}>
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

      {seen.length ? (
        <section>
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Last seen working</h2>
          <ul className={`${card} mt-3 divide-y divide-neutral-100 text-sm`}>
            {seen.map((x) => {
              const state = beatState(x.okAt, x.failAt);
              return (
                <li key={x.name} className="grid gap-1 p-3 sm:grid-cols-[14rem_10rem_1fr]">
                  <span className="font-medium">{x.name}</span>
                  <span className={state === "ok" ? "text-success-text" : state === "failing" ? "text-danger-text" : "text-neutral-500"} title={x.okAt ?? undefined}>
                    {state === "failing" ? `Failed ${ago(x.failAt)}` : state === "never" ? "No record yet" : ago(x.okAt)}
                  </span>
                  <span className="text-neutral-600">
                    {x.how}
                    {state === "failing" ? ` Last worked: ${ago(x.okAt)}.${x.note ? ` ${x.note}.` : ""}` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      <PlanAllowances res={allowances} done={sp.done} error={sp.error} />

      <section>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em]">Number orders to look at</h2>
        <p className="mt-1 text-sm text-neutral-600">&quot;purchased&quot; means the number is bought on Twilio but not connected yet. The customer can retry from their Phone number page.</p>
        {loadError ? <p className="mt-2 text-sm text-danger-text">Could not load: {loadError}</p> : null}
        {!s.serverDatabase ? <p className="mt-2 text-sm text-neutral-600">Add the server database key to see number orders.</p> : null}
        {s.serverDatabase && !loadError && !orders.length ? <p className="mt-2 text-sm text-neutral-600">Nothing waiting.</p> : null}
        {orders.length ? (
          <ul className={`${card} mt-3 divide-y divide-neutral-100 text-sm`}>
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
