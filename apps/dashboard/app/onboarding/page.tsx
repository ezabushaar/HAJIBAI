import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { startCheckout } from "@/app/actions/billing";
import { createOrg, saveBasics, setLive } from "@/app/actions/settings";
import { Wordmark } from "@/components/brand-mark";
import { FormError, Notice } from "@/components/notice";
import { TimezoneSelect } from "@/components/timezone-select";
import { btn, btnAccent, btnQuiet, input, label, panel } from "@/components/ui";
import { defaultGreeting } from "@/lib/core/greeting";
import { formatPhone } from "@/lib/core/phone";
import { integrationStatus } from "@/lib/server/env";
import { planPrice } from "@/lib/server/stripe";
import { loadSetup } from "@/lib/setup";
import { canManage, currentOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your receptionist" };

const TYPES: Array<[string, string]> = [
  ["clinic", "Clinic or medical office"],
  ["restaurant", "Restaurant or cafe"],
  ["retail", "Retail"],
  ["wholesale", "Wholesale or distribution"],
  ["services", "Professional or home services"],
  ["masjid", "Community or faith organization"],
  ["other", "Something else"],
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

type Params = { error?: string; paid?: string; n?: string };

export default async function Onboarding({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const ctx = await currentOrg();
  if (!ctx) redirect("/login");

  if (!ctx.org) {
    const zones = Intl.supportedValuesOf("timeZone");
    return (
      <Shell email={ctx.user.email ?? ""}>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Tell us about your business</h1>
        <p className="mt-2 text-neutral-600">Callers hear this name. You can change the rest later.</p>
        <div className="mt-4"><FormError code={sp.error} /></div>
        <form action={createOrg} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className={label}>Business name</label>
            <input id="name" name="name" required minLength={2} maxLength={80} autoComplete="organization" className={`${input} mt-1`} />
          </div>
          <div>
            <label htmlFor="business_type" className={label}>What kind of business is it?</label>
            <select id="business_type" name="business_type" defaultValue="other" className={`${input} mt-1`}>
              {TYPES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="timezone" className={label}>Time zone</label>
            <TimezoneSelect zones={zones} className={`${input} mt-1`} />
          </div>
          <button className={btn}>Continue</button>
        </form>
      </Shell>
    );
  }

  const org = ctx.org;
  const manager = canManage(org.role);
  const [setup, price] = await Promise.all([loadSetup(ctx.supabase), planPrice()]);
  const status = integrationStatus();
  const { steps } = setup;
  const current = !steps.basics ? "basics" : !steps.plan ? "plan" : !steps.number ? "number" : !steps.live ? "live" : "done";
  const waitingForPayment = sp.paid === "1" && !steps.plan;
  const tries = Math.min(Number(sp.n ?? "0") || 0, 10);

  return (
    <Shell email={ctx.user.email ?? ""}>
      {waitingForPayment && tries < 8 ? <meta httpEquiv="refresh" content={`4;url=/onboarding?paid=1&n=${tries + 1}`} /> : null}
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">Set up {org.name}</h1>
      <p className="mt-2 text-neutral-600">Four steps. Nothing reaches a caller until the last one.</p>
      <div className="mt-4 space-y-3">
        <FormError code={sp.error} />
        {!manager ? <Notice>Only an owner or admin of the organization can finish setup.</Notice> : null}
        {waitingForPayment ? <Notice tone="warn">Payment received. We are confirming it, which usually takes a few seconds. This page refreshes by itself.</Notice> : null}
        {sp.paid === "0" ? <Notice>Checkout was closed before paying. You have not been charged.</Notice> : null}
      </div>

      <ol className="mt-8 space-y-4">
        <Step n={1} title="Greeting and hours" done={steps.basics} open={current === "basics"} summary={setup.config?.greeting ?? ""}>
          <form action={saveBasics} className="space-y-4">
            <input type="hidden" name="from" value="onboarding" />
            <div>
              <label htmlFor="greeting" className={label}>Greeting, spoken at the start of every call</label>
              <textarea id="greeting" name="greeting" rows={3} maxLength={500} required className={`${input} mt-1`}
                defaultValue={setup.config?.greeting || defaultGreeting(org.name, org.businessType)} />
              <p className="mt-1 text-xs text-neutral-600">It must tell callers they are speaking with an AI assistant. Write it in the language most of your callers use.</p>
            </div>
            <fieldset>
              <legend className={label}>Opening hours</legend>
              <p className="text-xs text-neutral-600">Optional here. You can add different hours per day afterwards.</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {DAYS.map((d, i) => (
                  <label key={d} className="flex items-center gap-1.5">
                    <input type="checkbox" name="day" value={i} defaultChecked={i < 5} className="h-4 w-4 accent-carbon" /> {d}
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="opens" className="block text-xs text-neutral-600">Opens</label>
                  <input id="opens" name="opens" type="time" defaultValue="09:00" className={`${input} mt-1`} />
                </div>
                <div>
                  <label htmlFor="closes" className="block text-xs text-neutral-600">Closes</label>
                  <input id="closes" name="closes" type="time" defaultValue="17:00" className={`${input} mt-1`} />
                </div>
              </div>
            </fieldset>
            <button className={btn} disabled={!manager}>Save and continue</button>
          </form>
        </Step>

        <Step n={2} title="Subscription" done={steps.plan} open={current === "plan"}
          summary={
            setup.billing?.plan === "pilot"
              ? "Pilot plan, nothing to pay"
              : setup.trial.active
                ? `Free trial: ${setup.trial.daysLeft} days and ${setup.trial.callsLeft} calls left, no card needed`
                : "Active"
          }>
          {price ? (
            <p className="text-neutral-600">
              {price.productName ?? "HAJIB.AI receptionist"}: <strong className="text-carbon">{price.amountLabel}</strong> per {price.interval}. Includes one local phone number.
            </p>
          ) : null}
          {status.billingReady ? (
            <form action={startCheckout} className="mt-4">
              <input type="hidden" name="from" value="onboarding" />
              <button className={btn} disabled={!manager}>Continue to payment</button>
              <p className="mt-2 text-xs text-neutral-600">You pay on Stripe's secure page and can cancel from your billing page.</p>
            </form>
          ) : (
            <Notice>Billing is not open yet, so there is nothing to pay today. Your setup is saved, and this step opens as soon as billing does.</Notice>
          )}
        </Step>

        <Step n={3} title="Phone number" done={steps.number} open={current === "number"} summary={setup.number ? formatPhone(setup.number) : ""}>
          <p className="text-neutral-600">Pick a local number for callers to reach your receptionist. It is connected automatically.</p>
          <Link href="/dashboard/number" className={`${btn} mt-4`}>Choose your number</Link>
        </Step>

        <Step n={4} title="Approve and go live" done={steps.live} open={current === "live"} summary={status.voiceServiceLive ? "Live" : "Approved"}>
          <p className="text-neutral-600">
            Before you approve, add the answers callers ask for most. You can do it now or after going live, and only approved answers are ever used.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <form action={setLive}>
              <input type="hidden" name="from" value="onboarding" />
              <input type="hidden" name="live" value="1" />
              <button className={btnAccent} disabled={!manager}>Approve and go live</button>
            </form>
            <Link href="/dashboard/knowledge" className={btnQuiet}>Add knowledge first</Link>
          </div>
        </Step>
      </ol>

      {current === "done" ? (
        <div className="mt-8 space-y-3">
          {status.voiceServiceLive ? (
            <Notice tone="ok">Setup is complete. Calls to {setup.number ? formatPhone(setup.number) : "your number"} are answered by your receptionist.</Notice>
          ) : (
            <Notice tone="warn">
              Your side of setup is complete. Calls to {setup.number ? formatPhone(setup.number) : "your number"} are not answered yet, because the phone service is not switched on.
            </Notice>
          )}
          <Link href="/dashboard" className={btn}>Open your dashboard</Link>
        </div>
      ) : (
        <p className="mt-8 text-sm"><Link href="/dashboard" className="text-neutral-600 underline underline-offset-2 hover:text-carbon">Finish later and open the dashboard</Link></p>
      )}
    </Shell>
  );
}

function Shell({ email, children }: { email: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <div className="mb-10 flex items-center justify-between gap-4">
        <Link href="/" className="block w-fit p-1" aria-label="HAJIB.AI">
          <Wordmark className="h-[18px] w-auto text-carbon" />
        </Link>
        <form action={signOut} className="flex items-center gap-3 text-sm text-neutral-600">
          <span className="hidden sm:inline">{email}</span>
          <button className="underline underline-offset-2 hover:text-carbon">Sign out</button>
        </form>
      </div>
      {children}
    </main>
  );
}

function Step({ n, title, done, open, summary, children }: {
  n: number; title: string; done: boolean; open: boolean; summary: string; children: React.ReactNode;
}) {
  return (
    <li className={`${panel} ${open ? "border-carbon" : ""} p-5`}>
      <div className="flex items-start gap-4">
        <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs ${done ? "bg-carbon text-white" : open ? "border border-carbon text-carbon" : "bg-neutral-100 text-neutral-500"}`}>
          {done ? "✓" : `0${n}`}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold leading-8">
            {title} <span className="sr-only">{done ? "(done)" : open ? "(current step)" : "(not started)"}</span>
          </h2>
          {done && summary ? <p className="truncate text-sm text-neutral-600">{summary}</p> : null}
          {open ? <div className="mt-3">{children}</div> : null}
        </div>
      </div>
    </li>
  );
}
