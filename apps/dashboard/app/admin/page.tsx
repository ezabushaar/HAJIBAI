import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { panel } from "@/components/ui";
import { formatPhone } from "@/lib/core/phone";
import { adminDb } from "@/lib/server/admin-db";
import { integrationStatus, isPlatformAdmin } from "@/lib/server/env";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Platform status" };
export const dynamic = "force-dynamic";

// For the platform owner only. Shows which integrations are configured (yes or no, never a value)
// and every organization's state. Anyone else gets a plain "not found".
export default async function Admin() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!isPlatformAdmin(data.user?.email)) notFound();

  const s = integrationStatus();
  const checks: Array<[string, boolean, string]> = [
    ["Server database key", s.serverDatabase, "SUPABASE_SERVICE_ROLE_KEY. Needed by billing, number setup and this page."],
    ["Stripe secret key", s.stripeKey, `STRIPE_SECRET_KEY.${s.stripeMode ? ` Current mode: ${s.stripeMode}.` : ""}`],
    ["Stripe price", s.stripePrice, "STRIPE_PRICE_ID. The monthly plan customers subscribe to."],
    ["Stripe webhook secret", s.stripeWebhook, "STRIPE_WEBHOOK_SECRET. Endpoint: /api/stripe/webhook"],
    ["Twilio", s.carrier, "TWILIO_ACCOUNT_SID, TWILIO_API_KEY_SID, TWILIO_API_KEY_SECRET, TWILIO_TRUNK_SID."],
    ["LiveKit", s.voicePlatform, "LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, LIVEKIT_INBOUND_TRUNK_ID."],
    ["Voice service marked live", s.voiceServiceLive, "VOICE_SERVICE_LIVE=1 once the voice agent is deployed and a real test call was answered. Until then customers are told that calls are not answered yet."],
    ["Number buying switch", s.provisioningSwitch, `PROVISIONING_ENABLED=1 lets paying customers buy numbers on your Twilio account. Cap: ${s.maxPlatformNumbers} numbers (MAX_PLATFORM_NUMBERS).`],
  ];

  let orgs: Array<{ id: string; name: string; status: string; created_at: string }> = [];
  let billing = new Map<string, { plan: string; status: string }>();
  let numbers = new Map<string, string>();
  let live = new Set<string>();
  let orders: Array<{ id: string; organization_id: string; e164: string; status: string; error: string | null; updated_at: string }> = [];
  let loadError: string | null = null;
  if (s.serverDatabase) {
    try {
      const db = adminDb();
      const [o, b, n, c, ord] = await Promise.all([
        db.from("organizations").select("id, name, status, created_at").order("created_at", { ascending: false }).limit(200),
        db.from("billing_accounts").select("organization_id, plan, status"),
        db.from("phone_numbers").select("organization_id, e164"),
        db.from("receptionist_configs").select("organization_id").eq("published", true),
        db.from("number_orders").select("id, organization_id, e164, status, error, updated_at").in("status", ["pending", "purchased", "failed"]).order("updated_at", { ascending: false }).limit(50),
      ]);
      const failed = [o, b, n, c, ord].find((r) => r.error);
      if (failed?.error) throw new Error(failed.error.message);
      orgs = o.data ?? [];
      billing = new Map((b.data ?? []).map((r) => [r.organization_id, { plan: r.plan, status: r.status }]));
      numbers = new Map((n.data ?? []).map((r) => [r.organization_id, r.e164]));
      live = new Set((c.data ?? []).map((r) => r.organization_id));
      orders = ord.data ?? [];
    } catch (e) {
      loadError = e instanceof Error ? e.message : "could not load";
    }
  }
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));

  return (
    <main className="mx-auto max-w-5xl space-y-10 px-5 py-10">
      <div>
        <Link href="/dashboard" className="text-sm text-neutral-600 underline-offset-2 hover:text-carbon hover:underline">Back to my dashboard</Link>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Platform status</h1>
        <p className="mt-1 text-sm text-neutral-600">Visible only to platform admins. Settings are shown as present or missing, never their values.</p>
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

      <section>
        <h2 className="text-lg font-semibold">Organizations ({orgs.length})</h2>
        {loadError ? <p className="mt-2 text-sm text-danger-text">Could not load: {loadError}</p> : null}
        {!s.serverDatabase ? <p className="mt-2 text-sm text-neutral-600">Add the server database key to see organizations.</p> : null}
        {orgs.length ? (
          <div className={`${panel} mt-3 overflow-x-auto`}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 text-neutral-600">
                <tr>
                  {["Organization", "Created", "Plan", "Subscription", "Number", "Receptionist"].map((h) => <th key={h} className="p-3 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {orgs.map((o) => (
                  <tr key={o.id}>
                    <td className="p-3 font-medium">{o.name}{o.status !== "active" ? " (disabled)" : ""}</td>
                    <td className="p-3">{new Date(o.created_at).toLocaleDateString("en-US")}</td>
                    <td className="p-3">{billing.get(o.id)?.plan ?? "none"}</td>
                    <td className="p-3">{billing.get(o.id)?.status ?? "none"}</td>
                    <td className="p-3">{numbers.has(o.id) ? formatPhone(numbers.get(o.id) as string) : "none"}</td>
                    <td className="p-3">{live.has(o.id) ? "Live" : "Draft"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section>
        <h2 className="text-lg font-semibold">Number orders to look at</h2>
        <p className="mt-1 text-sm text-neutral-600">"purchased" means the number is bought on Twilio but not connected yet. The customer can retry from their Phone number page.</p>
        {!orders.length ? <p className="mt-2 text-sm text-neutral-600">Nothing waiting.</p> : null}
        {orders.length ? (
          <ul className={`${panel} mt-3 divide-y divide-neutral-200 text-sm`}>
            {orders.map((o) => (
              <li key={o.id} className="p-3">
                <span className="font-medium">{formatPhone(o.e164)}</span> for {orgName.get(o.organization_id) ?? o.organization_id}: {o.status}
                {o.error ? <span className="text-neutral-600"> ({o.error})</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </main>
  );
}
