import type { Metadata } from "next";
import Link from "next/link";
import { purchaseNumber } from "@/app/actions/number";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, input, label, link, panel } from "@/components/ui";
import { canBuyNumber } from "@/lib/core/billing";
import { forwardingCodes } from "@/lib/core/forwarding";
import { formatPhone, isUsLocalE164, parseAreaCode, parseState, US_STATES } from "@/lib/core/phone";
import type { AvailableNumber } from "@/lib/core/twilio";
import { integrationStatus } from "@/lib/server/env";
import { numberSearchReady, numberSetupReady, searchNumbers } from "@/lib/server/provisioning";
import { loadSetup } from "@/lib/setup";
import { canManage, requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Phone number" };

type Params = { area?: string; state?: string; confirm?: string; error?: string; done?: string };

export default async function NumberPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const setup = await loadSetup(supabase);
  const manager = canManage(org.role);

  if (setup.number) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Phone number</h1>
        {sp.done ? <Notice tone="ok">Your number is connected.</Notice> : null}
        <div className={`${panel} p-5`}>
          <div className="text-xs text-slate">Your receptionist line</div>
          <div className="mt-1 font-mono text-3xl font-medium tabular-nums tracking-[-0.02em]">{formatPhone(setup.number)}</div>
        </div>
        <div className="max-w-2xl space-y-2 text-sm text-neutral-600">
          {integrationStatus().voiceServiceLive ? (
            <p>Calls to this number are answered by your receptionist once it is live. Until then, callers hear a short message that the line is not set up.</p>
          ) : (
            <p>The phone service is not switched on yet, so calls to this number are not answered. Nothing else is needed from you for that.</p>
          )}
          <p>To keep your current number, turn on call forwarding from it to this line. The codes below work for most US carriers.</p>
          {!setup.steps.live ? <p><Link href="/dashboard/settings" className={link}>Approve your receptionist</Link> to start taking calls.</p> : null}
        </div>
        <div className={`${panel} max-w-2xl p-5`}>
          <h2 className="font-semibold">Forward your existing number</h2>
          <p className="mt-1 text-sm text-neutral-600">Dial these from the phone whose calls you want answered. A good start is forwarding only the calls you miss, so you still pick up when you can.</p>
          <div className="mt-5 space-y-6">
            {forwardingCodes(setup.number).map((family) => (
              <div key={family.key}>
                <h3 className="text-sm font-medium">{family.name}</h3>
                <p className="mt-0.5 text-xs text-slate">{family.note}</p>
                <dl className="mt-3 divide-y divide-neutral-100 rounded-lg border border-neutral-200">
                  {family.codes.map((code) => (
                    <div key={code.kind} className="flex items-center justify-between gap-4 px-3 py-2 text-sm">
                      <dt className="text-neutral-600">{code.label}</dt>
                      <dd dir="ltr" className="font-mono tabular-nums">{code.dial}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs text-slate">Codes differ between carriers and business phone systems. If a code does not work, ask your phone company to forward calls to {formatPhone(setup.number)}. Make a test call from another phone after you set it up.</p>
        </div>
      </section>
    );
  }

  const heading = <h1 className="text-2xl font-semibold tracking-[-0.02em]">Choose your phone number</h1>;

  if (setup.openOrder) {
    return (
      <section className="space-y-4">
        {heading}
        <FormError code={sp.error} />
        <Notice tone="warn">{formatPhone(setup.openOrder.e164)} is reserved for you and we are finishing the connection.</Notice>
        {manager ? (
          <form action={purchaseNumber}>
            <input type="hidden" name="e164" value={setup.openOrder.e164} />
            <SubmitButton className={btn} pendingText="Connecting...">Finish connecting this number</SubmitButton>
          </form>
        ) : null}
      </section>
    );
  }

  if (!canBuyNumber(setup.billingState)) {
    return (
      <section className="space-y-4">
        {heading}
        {setup.billing?.plan === "pilot" ? (
          <Notice>Your organization is on the pilot plan. Our team sets up your number with you.</Notice>
        ) : (
          <>
            <Notice>A number is added once your subscription is active.</Notice>
            <Link href="/dashboard/billing" className={btn}>Go to billing</Link>
          </>
        )}
      </section>
    );
  }

  if (!numberSetupReady() || !numberSearchReady()) {
    return (
      <section className="space-y-4">
        {heading}
        <Notice>Number setup is not open yet. Your subscription is active, and you will be able to choose a number here as soon as it opens.</Notice>
      </section>
    );
  }

  if (!manager) {
    return (
      <section className="space-y-4">
        {heading}
        <Notice>Only an owner or admin of the organization can choose the number.</Notice>
      </section>
    );
  }

  const confirm = sp.confirm && isUsLocalE164(sp.confirm) ? sp.confirm : null;
  if (confirm) {
    return (
      <section className="space-y-4">
        {heading}
        <div className={`${panel} max-w-xl p-5`}>
          <div className="text-sm text-neutral-600">You picked</div>
          <div className="mt-1 font-mono text-3xl font-medium tabular-nums tracking-[-0.02em]">{formatPhone(confirm)}</div>
          <p className="mt-3 text-sm text-neutral-600">
            This becomes your organization's line and is included in your subscription. One number per organization, and it cannot be swapped from this page afterwards.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <form action={purchaseNumber}>
              <input type="hidden" name="e164" value={confirm} />
              <SubmitButton className={btn} pendingText="Setting up your number...">Confirm this number</SubmitButton>
            </form>
            <Link href="/dashboard/number" className={btnQuiet}>Pick a different one</Link>
          </div>
        </div>
      </section>
    );
  }

  const areaCode = sp.area ? parseAreaCode(sp.area) : null;
  const state = sp.state ? parseState(sp.state) : null;
  const searched = sp.area !== undefined || sp.state !== undefined;
  let results: AvailableNumber[] = [];
  let searchError: string | null = null;
  if (searched) {
    if (sp.area && !areaCode) {
      searchError = "An area code is three digits, like 317.";
    } else {
      const { data: allowed } = await supabase.rpc("rate_limit_hit", { p_action: "number_search" });
      if (!allowed) {
        searchError = "Too many searches. Wait a few minutes, then try again.";
      } else {
        try {
          results = await searchNumbers({ areaCode, state });
        } catch {
          searchError = "The number search is not responding. Try again in a moment.";
        }
      }
    }
  }

  return (
    <section className="space-y-5">
      {heading}
      <p className="max-w-2xl text-sm text-neutral-600">Search for a local number. Callers dial it directly, or you forward your current line to it.</p>
      <FormError code={sp.error} />
      <form method="get" className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="area" className={label}>Area code</label>
          <input id="area" name="area" inputMode="numeric" maxLength={5} placeholder="317" defaultValue={sp.area ?? ""} className={`${input} mt-1 w-28`} />
        </div>
        <div>
          <label htmlFor="state" className={label}>State</label>
          <select id="state" name="state" defaultValue={state ?? ""} className={`${input} mt-1 w-28`}>
            <option value="">Any</option>
            {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <button className={btnQuiet}>Search numbers</button>
      </form>
      {searchError ? <Notice tone="bad">{searchError}</Notice> : null}
      {searched && !searchError && !results.length ? (
        <Notice>No numbers are available for that search right now. Try a neighboring area code, or search by state only.</Notice>
      ) : null}
      {results.length ? (
        <ul className={`${panel} divide-y divide-neutral-200`}>
          {results.map((n) => (
            <li key={n.e164} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <span>
                <span className="font-mono font-medium tabular-nums">{n.display}</span>
                <span className="ms-3 text-sm text-neutral-600">{[n.locality, n.region].filter(Boolean).join(", ")}</span>
              </span>
              <Link href={`/dashboard/number?confirm=${encodeURIComponent(n.e164)}`} className={btnQuiet}>Choose</Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
