import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import { startCheckout } from "@/app/actions/billing";
import { readSite } from "@/app/actions/knowledge";
import { createOrg, saveBasics, setLive } from "@/app/actions/settings";
import { acceptInvite } from "@/app/actions/team";
import { Wordmark } from "@/components/brand-mark";
import { FormError, Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { TimezoneSelect } from "@/components/timezone-select";
import { btn, btnAccent, btnQuiet, input, label, link, panel } from "@/components/ui";
import { defaultGreeting } from "@/lib/core/greeting";
import { formatPhone } from "@/lib/core/phone";
import { integrationStatus } from "@/lib/server/env";
import { planPrice } from "@/lib/server/stripe";
import { confirmedEmail, invitesForEmail } from "@/lib/server/team";
import { loadSetup } from "@/lib/setup";
import { canManage, currentOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your receptionist" };
// Reading a website takes a few seconds per page, and the first step can do that.
export const maxDuration = 60;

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
// What can go wrong when joining from an invitation. Other codes belong to the setup forms.
const INVITE_ERRORS: Record<string, string> = {
  invalid: "That invitation has expired, was revoked or was already used. Ask the owner for a new one.",
  other_email: "That invitation is for a different email address.",
  has_org: "Your account already belongs to an organization.",
  unconfirmed: "Your email address is not confirmed yet. Use the sign-in link from your email first.",
};
const STEPS = ["Your business", "Website", "Greeting and hours", "Subscription", "Phone number", "Go live"];

type Params = { error?: string; paid?: string; n?: string; site?: string; skip?: string; read?: string };

export default async function Onboarding({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const ctx = await currentOrg();
  if (!ctx) redirect("/login");

  if (!ctx.org) {
    const zones = Intl.supportedValuesOf("timeZone");
    // Someone invited as staff who signed in without the invitation link joins from here.
    const email = confirmedEmail(ctx.user);
    const invites = email ? await invitesForEmail(email) : [];
    const inviteError = sp.error && INVITE_ERRORS[sp.error];
    return (
      <Shell email={ctx.user.email ?? ""}>
        {invites.length || inviteError ? (
          <div className="mb-8 space-y-3">
            {inviteError ? <Notice tone="bad">{inviteError}</Notice> : null}
            {invites.map((i) => (
              <form key={i.id} action={acceptInvite} className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <input type="hidden" name="invite_id" value={i.id} />
                <p className="text-sm">
                  You were invited to join <span className="font-medium" dir="auto">{i.orgName}</span> as staff.
                </p>
                <SubmitButton className={btn} pendingText="Joining...">Join the team</SubmitButton>
              </form>
            ))}
            {invites.length ? <p className="text-sm text-neutral-600">Or set up your own business below.</p> : null}
          </div>
        ) : null}
        <Progress flags={STEPS.map(() => false)} current={0} />
        <h1 className="mt-8 text-2xl font-semibold tracking-[-0.02em]">Start with your website</h1>
        <p className="mt-2 text-neutral-600">
          Paste your website and we read it for your hours, services and common answers. You approve everything before a caller hears it.
        </p>
        <div className="mt-4"><FormError code={inviteError ? undefined : sp.error} /></div>
        <form action={createOrg} className="mt-6 space-y-5">
          <div>
            <label htmlFor="website" className={label}>Website, optional</label>
            <input
              id="website"
              name="website"
              maxLength={300}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="url"
              placeholder="example.com"
              className={`${input} mt-1`}
            />
            <p className="mt-1 text-xs text-neutral-600">No website? Leave it empty and add answers by hand later.</p>
          </div>
          <div>
            <label htmlFor="name" className={label}>Business name</label>
            <input id="name" name="name" dir="auto" required minLength={2} maxLength={80} autoComplete="organization" className={`${input} mt-1`} />
            <p className="mt-1 text-xs text-neutral-600">Callers hear this name.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="business_type" className={label}>Kind of business</label>
              <select id="business_type" name="business_type" defaultValue="other" className={`${input} mt-1`}>
                {TYPES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="timezone" className={label}>Time zone</label>
              <TimezoneSelect zones={zones} className={`${input} mt-1`} />
            </div>
          </div>
          <SubmitButton className={btn} pendingText="Creating...">Continue</SubmitButton>
        </form>
      </Shell>
    );
  }

  const org = ctx.org;
  const manager = canManage(org.role);
  const [setup, price, sites] = await Promise.all([
    loadSetup(ctx.supabase),
    planPrice(),
    ctx.supabase.from("knowledge_sources").select("id, title, url").eq("kind", "website").limit(1),
  ]);
  const status = integrationStatus();
  const { steps } = setup;
  const site = sites.data?.[0] ?? null;
  const siteProblem = !!sp.error && (sp.error.startsWith("site_") || sp.error === "rate");
  // The website step is optional: it is done once a site is read, and passed once the greeting is saved.
  const websiteOpen = !site && !steps.basics && (sp.skip !== "1" || siteProblem);
  const current = websiteOpen ? "website" : !steps.basics ? "basics" : !steps.plan ? "plan" : !steps.number ? "number" : !steps.live ? "live" : "done";
  const order = ["website", "basics", "plan", "number", "live", "done"];
  const doneFlags = [true, !!site || steps.basics, steps.basics, steps.plan, steps.number, steps.live];
  const waitingForPayment = sp.paid === "1" && !steps.plan;
  const tries = Math.min(Number(sp.n ?? "0") || 0, 10);
  const prefill = (sp.site ?? "").slice(0, 300);

  return (
    <Shell email={ctx.user.email ?? ""}>
      {waitingForPayment && tries < 8 ? <meta httpEquiv="refresh" content={`4;url=/onboarding?paid=1&n=${tries + 1}`} /> : null}
      <Progress flags={doneFlags} current={order.indexOf(current) + 1} />
      <h1 className="mt-8 text-2xl font-semibold tracking-[-0.02em]">
        Set up <span dir="auto">{org.name}</span>
      </h1>
      <p className="mt-2 text-neutral-600">Nothing reaches a caller until the last step.</p>
      <div className="mt-4 space-y-3">
        <FormError code={sp.error} />
        {!manager ? <Notice>Only an owner or admin of the organization can finish setup.</Notice> : null}
        {sp.read ? (
          <Notice tone="ok">
            We read {sp.read === "1" ? "1 page" : `${Number(sp.read) || 0} pages`}. The answers we found wait for your approval in Knowledge.
          </Notice>
        ) : null}
        {waitingForPayment ? <Notice tone="warn">Payment received. We are confirming it, which usually takes a few seconds. This page refreshes by itself.</Notice> : null}
        {sp.paid === "0" ? <Notice>Checkout was closed before paying. You have not been charged.</Notice> : null}
      </div>

      <ol className="mt-8 space-y-3">
        <Step n={1} title="Your website" done={!!site} open={current === "website"} summary={site ? site.url ?? site.title : "Skipped. You can add it in Knowledge."} skipped={!site && current !== "website"}>
          <p className="text-sm text-neutral-600">
            We read up to a few dozen pages of your site and turn them into answers. Nothing is used until you approve it. This takes up to a minute.
          </p>
          <form action={readSite} className="mt-4 space-y-4">
            <input type="hidden" name="from" value="onboarding" />
            <div>
              <label htmlFor="url" className={label}>Website address</label>
              <input
                id="url"
                name="url"
                required
                maxLength={300}
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                defaultValue={prefill}
                placeholder="example.com"
                className={`${input} mt-1`}
              />
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="mine" required className="mt-0.5 h-4 w-4 accent-carbon" />
              <span>This is my organization&apos;s website, and I may use its content.</span>
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <SubmitButton className={btn} pendingText="Reading your website..." disabled={!manager}>Read my website</SubmitButton>
              <Link href="/onboarding?skip=1" className={`${link} text-sm`}>Skip, I have no website</Link>
            </div>
          </form>
        </Step>

        <Step n={2} title="Greeting and hours" done={steps.basics} open={current === "basics"} summary={setup.config?.greeting ?? ""}>
          <form action={saveBasics} className="space-y-5">
            <input type="hidden" name="from" value="onboarding" />
            <div>
              <label htmlFor="greeting" className={label}>Greeting, spoken at the start of every call</label>
              <textarea
                id="greeting"
                name="greeting"
                dir="auto"
                rows={3}
                maxLength={500}
                required
                className={`${input} mt-1`}
                defaultValue={setup.config?.greeting || defaultGreeting(org.name, org.businessType)}
              />
              <p className="mt-1 text-xs text-neutral-600">It must tell callers they are speaking with an AI assistant. Write it in the language most of your callers use.</p>
            </div>
            <fieldset>
              <legend className={label}>Opening hours</legend>
              <p className="text-xs text-neutral-600">Optional here. You can set different hours per day afterwards.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {DAYS.map((d, i) => (
                  <label
                    key={d}
                    className="flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-neutral-300 px-3 text-sm has-checked:border-carbon has-checked:bg-neutral-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600"
                  >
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
            <SubmitButton className={btn} pendingText="Saving..." disabled={!manager}>Save and continue</SubmitButton>
          </form>
        </Step>

        <Step
          n={3}
          title="Subscription"
          done={steps.plan}
          open={current === "plan"}
          summary={
            setup.billing?.plan === "pilot"
              ? "Pilot plan, nothing to pay"
              : setup.trial.active
                ? `Free trial: ${setup.trial.daysLeft} days and ${setup.trial.callsLeft} calls left, no card needed`
                : "Active"
          }
        >
          {price ? (
            <p className="text-neutral-600">
              {price.productName ?? "HAJIB.AI receptionist"}: <strong className="text-carbon">{price.amountLabel}</strong> per {price.interval}. Includes one local phone number.
            </p>
          ) : null}
          {status.billingReady ? (
            <form action={startCheckout} className="mt-4">
              <input type="hidden" name="from" value="onboarding" />
              <SubmitButton className={btn} pendingText="Opening checkout..." disabled={!manager}>Continue to payment</SubmitButton>
              <p className="mt-2 text-xs text-neutral-600">You pay on Stripe&apos;s secure page and can cancel from your billing page.</p>
            </form>
          ) : (
            <Notice>Billing is not open yet, so there is nothing to pay today. Your setup is saved, and this step opens as soon as billing does.</Notice>
          )}
        </Step>

        <Step n={4} title="Phone number" done={steps.number} open={current === "number"} summary={setup.number ? formatPhone(setup.number) : ""}>
          <p className="text-neutral-600">Pick a local number for callers to reach your receptionist. It is connected automatically.</p>
          <Link href="/dashboard/number" className={`${btn} mt-4`}>Choose your number</Link>
        </Step>

        <Step n={5} title="Approve and go live" done={steps.live} open={current === "live"} summary={status.voiceServiceLive ? "Live" : "Approved"}>
          <p className="text-neutral-600">
            Before you approve, check the answers callers ask for most. You can do it now or after going live, and only approved answers are ever used.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <form action={setLive}>
              <input type="hidden" name="from" value="onboarding" />
              <input type="hidden" name="live" value="1" />
              <SubmitButton className={btnAccent} pendingText="Going live..." disabled={!manager}>Approve and go live</SubmitButton>
            </form>
            <Link href="/dashboard/knowledge" className={btnQuiet}>Check knowledge first</Link>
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
        <p className="mt-8 text-sm">
          <Link href="/dashboard" className="text-neutral-600 underline underline-offset-2 hover:text-carbon">Finish later and open the dashboard</Link>
        </p>
      )}
    </Shell>
  );
}

// Where the person is in setup: six short bars, and the step named in words for screen readers.
function Progress({ flags, current }: { flags: boolean[]; current: number }) {
  const at = Math.min(current, STEPS.length - 1);
  const done = flags.filter(Boolean).length;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-medium text-carbon">
          {current >= STEPS.length ? "All steps done" : `Step ${at + 1} of ${STEPS.length}: ${STEPS[at]}`}
        </span>
        <span className="font-mono tabular-nums text-slate">{done} of {STEPS.length} done</span>
      </div>
      <div className="mt-2 flex gap-1" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={done}>
        {STEPS.map((name, i) => (
          <span key={name} className={`h-1.5 flex-1 rounded-full ${flags[i] ? "bg-carbon" : i === at ? "bg-neutral-400" : "bg-neutral-200"}`} />
        ))}
      </div>
    </div>
  );
}

function Shell({ email, children }: { email: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-5 sm:py-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Link href="/" className="block w-fit rounded p-1 focus-visible:outline-2 focus-visible:outline-teal-600" aria-label="HAJIB.AI">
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

function Step({ n, title, done, open, summary, skipped, children }: {
  n: number; title: string; done: boolean; open: boolean; summary: string; skipped?: boolean; children: React.ReactNode;
}) {
  return (
    <li className={`${panel} ${open ? "border-carbon shadow-[0_0_0_1px_var(--color-carbon)]" : ""} p-4 sm:p-5`} aria-current={open ? "step" : undefined}>
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-xs ${
            done ? "bg-carbon text-white" : open ? "border border-carbon text-carbon" : "bg-neutral-100 text-neutral-500"
          }`}
        >
          {done ? "✓" : skipped ? "-" : `0${n}`}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`font-semibold leading-8 ${!open && !done ? "text-neutral-600" : ""}`}>
            {title} <span className="sr-only">{done ? "(done)" : open ? "(current step)" : skipped ? "(skipped)" : "(not started)"}</span>
          </h2>
          {(done || skipped) && summary && !open ? <p className="truncate text-sm text-neutral-600" dir="auto">{summary}</p> : null}
          {open ? <div className="mt-3">{children}</div> : null}
        </div>
      </div>
    </li>
  );
}
