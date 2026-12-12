import type { Metadata } from "next";
import Link from "next/link";
import { link, panel } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { integrationStatus } from "@/lib/server/env";
import { PlanAllowances } from "@/components/admin/plan-allowances";
import { loadPlanAllowances } from "@/lib/server/admin-usage";
import { stripe } from "@/lib/server/stripe";
import { runStripeSetup } from "@/lib/server/stripe-setup";

export const metadata: Metadata = { title: "Platform status" };
export const dynamic = "force-dynamic";

// Which integrations are configured (yes or no, never a value) and number orders that need a look.
export default async function PlatformStatus({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const s = integrationStatus();
  const allowances = await loadPlanAllowances();
  const stripeSetup = s.stripeKey && s.serverDatabase ? await runStripeSetup(stripe()) : null;
  const checks: Array<[string, boolean, string]> = [
    ["Server database key", s.serverDatabase, "SUPABASE_SERVICE_ROLE_KEY. Needed by billing, number setup and the admin panel."],
    ["Stripe secret key", s.stripeKey, `HAJIB_STRIPE_SECRET_KEY (from the Vercel Stripe integration) or STRIPE_SECRET_KEY. Also used to read MRR.${s.stripeMode ? ` Current mode: ${s.stripeMode}.` : ""}`],
    ["Stripe plans and webhook", !!stripeSetup?.ok, stripeSetup ? `Set up automatically (${stripeSetup.mode} mode): ${stripeSetup.detail}` : "Needs the Stripe key and the server database key."],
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
