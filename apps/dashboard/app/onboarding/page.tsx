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
import { BusinessStart, type BusinessKind } from "@/components/business-start";
import { HtmlLang } from "@/components/html-lang";
import { PlanCards } from "@/components/plan-cards";
import { TestCall } from "@/components/test-call";
import { translator, type Locale, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { btn, btnAccent, btnQuiet, input, label, link, panel } from "@/components/ui";
import { greetingFor } from "@/lib/core/greeting";
import { formatPhone, US_STATES } from "@/lib/core/phone";
import { integrationStatus } from "@/lib/server/env";
import { confirmedEmail, invitesForEmail } from "@/lib/server/team";
import { loadSetup } from "@/lib/setup";
import { loadReceptionistStatus } from "@/lib/server/receptionist-status";
import { canManage, currentOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your receptionist" };
// Reading a website takes a few seconds per page, and the first step can do that.
export const maxDuration = 60;

const KIND_ICONS: Record<string, string> = {
  restaurant: "M7 3v8a2 2 0 0 0 2 2v8M11 3v8M15 3c-1.5 2-2 4-2 7h3v11",
  clinic: "M12 6v12M6 12h12M4 4h16v16H4z",
  services: "M14.5 5.5a3.5 3.5 0 0 0-4.6 4.6L4 16v4h4l5.9-5.9a3.5 3.5 0 0 0 4.6-4.6l-2.3 2.3-2.4-.6-.6-2.4z",
  retail: "M4 8h16l-1 12H5zM8 8V6a4 4 0 0 1 8 0v2",
  wholesale: "M3 7h11v10H3zM14 10h4l3 3v4h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01",
  masjid: "M12 3c2 2 4 3 4 6v1H8V9c0-3 2-4 4-6zM5 21V12h14v9M10 21v-4a2 2 0 0 1 4 0v4",
  other: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12h8M12 8v8",
};
const KINDS = ["restaurant", "clinic", "services", "retail", "wholesale", "masjid", "other"];
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
// What can go wrong when joining from an invitation. Other codes belong to the setup forms.
const INVITE_ERRORS = new Set(["invalid", "other_email", "has_org", "unconfirmed"]);
const STEPS: MessageKey[] = ["onb.step.business", "onb.step.website", "onb.step.greeting", "onb.step.plan", "onb.step.number", "onb.step.live"];

type Params = { error?: string; paid?: string; n?: string; site?: string; skip?: string; read?: string };

export default async function Onboarding({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const ctx = await currentOrg();
  if (!ctx) redirect("/login");
  const { t, locale } = await getT();

  if (!ctx.org) {
    const zones = Intl.supportedValuesOf("timeZone");
    // Filled in from the sign-up page (business name, mobile) or the Google account (name).
    const meta = (ctx.user.user_metadata ?? {}) as Record<string, unknown>;
    // Someone invited as staff who signed in without the invitation link joins from here.
    const email = confirmedEmail(ctx.user);
    const invites = email ? await invitesForEmail(email) : [];
    const inviteError = sp.error && INVITE_ERRORS.has(sp.error) ? t(`onb.invite.${sp.error}` as MessageKey) : null;
    const kinds: BusinessKind[] = KINDS.map((k) => ({
      value: k,
      name: t(`onb.kind.${k}` as MessageKey),
      hint: t(`onb.kindHint.${k}` as MessageKey),
      icon: KIND_ICONS[k]!,
    }));
    return (
      <Shell email={ctx.user.email ?? ""} locale={locale}>
        {invites.length || inviteError ? (
          <div className="mb-8 space-y-3">
            {inviteError ? <Notice tone="bad">{inviteError}</Notice> : null}
            {invites.map((i) => (
              <form key={i.id} action={acceptInvite} className={`${panel} flex flex-wrap items-center justify-between gap-3 p-4`}>
                <input type="hidden" name="invite_id" value={i.id} />
                <p className="text-sm">
                  {t("onb.invitedTo")} <span className="font-medium" dir="auto">{i.orgName}</span>
                </p>
                <SubmitButton className={btn} pendingText={t("onb.joining")}>{t("onb.join")}</SubmitButton>
              </form>
            ))}
            {invites.length ? <p className="text-sm text-neutral-600">{t("onb.orOwn")}</p> : null}
          </div>
        ) : null}
        <Progress flags={STEPS.map(() => false)} current={0} t={t} />
        <div className="hj-enter">
          <h1 className="mt-8 text-[1.75rem] font-semibold leading-tight tracking-[-0.025em]">{t("onb.startTitle")}</h1>
          <p className="mt-2 text-neutral-600">{t("onb.startIntro")}</p>
          <div className="mt-4"><FormError code={inviteError ? undefined : sp.error} locale={locale} /></div>
          <form action={createOrg} className="mt-6 space-y-6">
            <BusinessStart
              defaultName={typeof meta.business_name === "string" ? meta.business_name : ""}
              kinds={kinds}
              locale={locale}
              text={{
                kind: t("onb.kindLabel"),
                name: t("onb.nameLabel"),
                nameHint: t("onb.nameHint"),
                website: t("onb.websiteLabel"),
                websiteHint: t("onb.websiteHint"),
                zone: t("onb.zoneLabel"),
                preview: t("onb.previewLabel"),
                previewEmpty: t("onb.previewEmpty"),
              }}
              zoneSelect={<TimezoneSelect zones={zones} className={`${input} mt-1`} />}
            />
            <fieldset className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5">
              <legend className="px-1 text-sm font-semibold">{t("onb.profile.title")}</legend>
              <p className="text-sm text-neutral-600">{t("onb.profile.intro")}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="legal_name" label={t("onb.profile.legalName")} hint={t("onb.profile.legalHint")} autoComplete="organization" />
                <Field id="ein" label={t("onb.profile.ein")} hint={t("onb.profile.einHint")} placeholder="12-3456789" inputMode="numeric" pattern="[0-9]{2}-?[0-9]{7}" ltr />
                <Field id="owner_name" label={t("onb.profile.owner")} autoComplete="name" defaultValue={typeof meta.full_name === "string" ? meta.full_name : typeof meta.name === "string" ? meta.name : ""} />
                <Field id="contact_phone" label={t("onb.profile.phone")} type="tel" autoComplete="tel" placeholder="(317) 555-0142" ltr defaultValue={typeof meta.phone === "string" ? formatPhone(meta.phone) : ""} />
              </div>
              <Field id="street" label={t("onb.profile.street")} autoComplete="street-address" />
              <div className="grid gap-4 sm:grid-cols-[1fr_7rem_8rem]">
                <Field id="city" label={t("onb.profile.city")} autoComplete="address-level2" />
                <div>
                  <label htmlFor="state" className={label}>{t("onb.profile.state")}</label>
                  <select id="state" name="state" required className={`${input} mt-1 h-12`} defaultValue="">
                    <option value="" disabled>{"--"}</option>
                    {US_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <Field id="postal" label={t("onb.profile.zip")} inputMode="numeric" pattern="[0-9]{5}" autoComplete="postal-code" ltr />
              </div>
            </fieldset>
            <SubmitButton className={`${btn} h-11 px-6`} pendingText={t("onb.creating")}>{t("onb.continue")}</SubmitButton>
          </form>
        </div>
      </Shell>
    );
  }

  const org = ctx.org;
  const manager = canManage(org.role);
  const [setup, sites] = await Promise.all([
    loadSetup(ctx.supabase),
    ctx.supabase.from("knowledge_sources").select("id, title, url").eq("kind", "website").limit(1),
  ]);
  const status = integrationStatus();
  const live = (await loadReceptionistStatus(ctx.supabase, setup)).state === "live";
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

  const readCount = Number(sp.read) || 0;
  const days = DAYS.map((d) => t(`onb.day.${d}` as MessageKey));

  return (
    <Shell email={ctx.user.email ?? ""} locale={locale}>
      {waitingForPayment && tries < 8 ? <meta httpEquiv="refresh" content={`4;url=/onboarding?paid=1&n=${tries + 1}`} /> : null}
      <Progress flags={doneFlags} current={order.indexOf(current) + 1} t={t} />
      <h1 className="mt-8 text-[1.75rem] font-semibold leading-tight tracking-[-0.025em]">
        {t("onb.setUp")} <span dir="auto">{org.name}</span>
      </h1>
      <p className="mt-2 text-neutral-600">{t("onb.nothingReaches")}</p>
      <div className="mt-4 space-y-3">
        <FormError code={sp.error} locale={locale} />
        {!manager ? <Notice>{t("onb.ownerOnly")}</Notice> : null}
        {sp.read ? <Notice tone="ok">{readCount === 1 ? t("onb.readOne") : t("onb.readMany", { n: readCount })}</Notice> : null}
        {waitingForPayment ? <Notice tone="warn">{t("onb.paymentWait")}</Notice> : null}
        {sp.paid === "0" ? <Notice>{t("onb.checkoutClosed")}</Notice> : null}
      </div>

      <ol className="mt-8 space-y-3">
        <Step n={1} t={t} title={t("onb.step.website")} done={!!site} open={current === "website"} summary={site ? site.url ?? site.title : t("onb.websiteSkipped")} skipped={!site && current !== "website"}>
          <p className="text-sm text-neutral-600">{t("onb.websiteIntro")}</p>
          <form action={readSite} className="mt-4 space-y-4">
            <input type="hidden" name="from" value="onboarding" />
            <div>
              <label htmlFor="url" className={label}>{t("onb.websiteAddress")}</label>
              <input id="url" name="url" required maxLength={300} inputMode="url" autoCapitalize="none" autoCorrect="off" defaultValue={prefill} placeholder="example.com" dir="ltr" className={`${input} mt-1`} />
            </div>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="mine" required className="mt-0.5 h-4 w-4 accent-carbon" />
              <span>{t("onb.websiteMine")}</span>
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <SubmitButton className={btn} pendingText={t("onb.reading")} disabled={!manager}>{t("onb.readSite")}</SubmitButton>
              <Link href="/onboarding?skip=1" className={`${link} text-sm`}>{t("onb.skipSite")}</Link>
            </div>
          </form>
        </Step>

        <Step n={2} t={t} title={t("onb.step.greeting")} done={steps.basics} open={current === "basics"} summary={setup.config?.greeting ?? ""}>
          <form action={saveBasics} className="space-y-5">
            <input type="hidden" name="from" value="onboarding" />
            <div>
              <label htmlFor="greeting" className={label}>{t("onb.greetingLabel")}</label>
              <textarea
                id="greeting"
                name="greeting"
                dir="auto"
                rows={3}
                maxLength={500}
                required
                className={`${input} mt-1`}
                defaultValue={setup.config?.greeting || greetingFor(locale, org.name, org.businessType)}
              />
              <p className="mt-1 text-xs text-neutral-600">{t("onb.greetingHint")}</p>
            </div>
            <fieldset>
              <legend className={label}>{t("onb.hoursLabel")}</legend>
              <p className="text-xs text-neutral-600">{t("onb.hoursHint")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {days.map((d, i) => (
                  <label
                    key={d}
                    className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 text-sm transition-colors has-checked:border-carbon has-checked:bg-carbon has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal-600"
                  >
                    <input type="checkbox" name="day" value={i} defaultChecked={i < 5} className="sr-only" /> {d}
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="opens" className="block text-xs text-neutral-600">{t("onb.opens")}</label>
                  <input id="opens" name="opens" type="time" defaultValue="09:00" className={`${input} mt-1`} />
                </div>
                <div>
                  <label htmlFor="closes" className="block text-xs text-neutral-600">{t("onb.closes")}</label>
                  <input id="closes" name="closes" type="time" defaultValue="17:00" className={`${input} mt-1`} />
                </div>
              </div>
            </fieldset>
            <SubmitButton className={btn} pendingText={t("common.saving")} disabled={!manager}>{t("onb.saveContinue")}</SubmitButton>
          </form>
        </Step>

        {steps.basics && current !== "done" ? (
          <li className="hj-pop overflow-hidden rounded-2xl bg-carbon p-5 text-white sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-medium text-teal-300">{t("onb.tryEyebrow")}</div>
                <h2 className="mt-1 text-lg font-semibold">{t("onb.tryTitle")}</h2>
                <p className="mt-1 max-w-md text-sm text-white/70">{t("onb.tryIntro")}</p>
              </div>
              <TestCall tone="dark" locale={locale} />
            </div>
          </li>
        ) : null}

        <Step
          n={3}
          t={t}
          title={t("onb.step.plan")}
          done={steps.plan}
          open={current === "plan"}
          summary={
            setup.billing?.plan === "pilot"
              ? t("onb.planPilot")
              : setup.trial.active
                ? t("onb.planTrial", { days: setup.trial.daysLeft, calls: setup.trial.callsLeft })
                : t("onb.planActive")
          }
        >
          {status.billingReady ? (
            <div className="mt-4 space-y-2">
              <PlanCards
                locale={locale}
                action={(plan) =>
                  manager ? (
                    <form action={startCheckout}>
                      <input type="hidden" name="from" value="onboarding" />
                      <input type="hidden" name="plan" value={plan} />
                      <SubmitButton className={`${btn} w-full`} pendingText={t("onb.openingCheckout")}>{t("billing.choosePlan")}</SubmitButton>
                    </form>
                  ) : null
                }
              />
              <p className="text-xs text-neutral-600">{t("onb.stripeNote")}</p>
            </div>
          ) : (
            <Notice>{t("onb.billingClosed")}</Notice>
          )}
        </Step>

        <Step n={4} t={t} title={t("onb.step.number")} done={steps.number} open={current === "number"} summary={setup.number ? formatPhone(setup.number) : ""}>
          <p className="text-neutral-600">{t("onb.numberIntro")}</p>
          <Link href="/dashboard/number" className={`${btn} mt-4`}>{t("onb.chooseNumber")}</Link>
        </Step>

        {setup.number ? (
          <li className="rounded-2xl bg-sand p-4 sm:p-5">
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <span>
                  <span className="block font-semibold text-ink">{t("fwd.title")}</span>
                  <span className="block text-sm text-sand-ink">{t("fwd.sub")}</span>
                </span>
                <span aria-hidden className="text-xl text-sand-ink transition-transform duration-200 group-open:rotate-90 rtl:-scale-x-100">›</span>
              </summary>
              <ol className="mt-4 space-y-3 text-[15px] text-ink">
                <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold">1</span><span>{t("fwd.s1")} <bdi dir="ltr" className="rounded-md bg-white px-2 py-0.5 font-mono font-semibold">*72 {formatPhone(setup.number)}</bdi></span></li>
                <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold">2</span><span>{t("fwd.s2")}</span></li>
                <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold">3</span><span>{t("fwd.s3")}</span></li>
              </ol>
              <p className="mt-4 text-sm text-sand-ink">{t("fwd.undo")} <bdi dir="ltr" className="font-mono font-semibold">*73</bdi>. {t("fwd.carrier")}</p>
            </details>
          </li>
        ) : null}

        <Step n={5} t={t} title={t("onb.step.live")} done={steps.live} open={current === "live"} summary={live ? t("onb.isLive") : t("onb.isApproved")}>
          <p className="text-neutral-600">{t("onb.liveIntro")}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <form action={setLive}>
              <input type="hidden" name="from" value="onboarding" />
              <input type="hidden" name="live" value="1" />
              <SubmitButton className={btnAccent} pendingText={t("onb.goingLive")} disabled={!manager}>{t("onb.goLive")}</SubmitButton>
            </form>
            <Link href="/dashboard/knowledge" className={btnQuiet}>{t("onb.checkKnowledge")}</Link>
          </div>
        </Step>
      </ol>

      {current === "done" ? (
        <div className="mt-8">
          <Celebrate title={t("onb.doneTitle")}>
            {live
              ? t("onb.doneLive", { number: setup.number ? formatPhone(setup.number) : t("onb.yourNumber") })
              : t("onb.donePending", { number: setup.number ? formatPhone(setup.number) : t("onb.yourNumber") })}
          </Celebrate>
          <Link href="/dashboard" className={`${btn} mt-5`}>{t("onb.openDashboard")}</Link>
        </div>
      ) : (
        <p className="mt-8 text-sm">
          <Link href="/dashboard" className="text-neutral-600 underline underline-offset-2 hover:text-carbon">{t("onb.finishLater")}</Link>
        </p>
      )}
    </Shell>
  );
}

type T = ReturnType<typeof translator>;

// A finished setup: rings that open out once, and a check that draws itself.
function Celebrate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="hj-pop relative overflow-hidden rounded-2xl bg-carbon p-6 text-white sm:p-8">
      <div aria-hidden className="pointer-events-none absolute -end-10 -top-10 h-48 w-48">
        {[0, 1, 2].map((i) => (
          <span key={i} className="hj-ripple absolute inset-0 rounded-full border border-teal-400/40" style={{ animationDelay: `${i * 0.35}s` }} />
        ))}
      </div>
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-500 text-carbon">
        <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
          <path className="hj-draw" d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <h2 className="mt-4 text-xl font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-white/75">{children}</p>
    </div>
  );
}

// Where the person is in setup: six bars that fill as steps finish, and the step in words.
function Progress({ flags, current, t }: { flags: boolean[]; current: number; t: T }) {
  const at = Math.min(current, STEPS.length - 1);
  const done = flags.filter(Boolean).length;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-xs">
        <span className="font-medium text-carbon">
          {current >= STEPS.length ? t("onb.allDone") : t("onb.stepOf", { n: at + 1, total: STEPS.length, name: t(STEPS[at]!) })}
        </span>
        <span className="font-mono tabular-nums text-slate">{t("onb.doneOf", { n: done, total: STEPS.length })}</span>
      </div>
      <div className="mt-2 flex gap-1" role="progressbar" aria-label={t("onb.progress")} aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={done}>
        {STEPS.map((name, i) => (
          <span key={name} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
            <span
              className={`absolute inset-y-0 start-0 rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.2,0,0,1)] ${flags[i] ? "w-full bg-carbon" : i === at ? "w-1/3 bg-neutral-400" : "w-0"}`}
              style={{ transitionDelay: `${i * 80}ms` }}
            />
          </span>
        ))}
      </div>
    </div>
  );
}

function Shell({ email, locale, children }: { email: string; locale: Locale; children: React.ReactNode }) {
  const t = translator(locale);
  const dir = locale === "ar" ? "rtl" : "ltr";
  return (
    <main lang={locale} dir={dir} className="mx-auto max-w-2xl px-4 py-8 sm:px-5 sm:py-10">
      <HtmlLang lang={locale} dir={dir} />
      <div className="mb-8 flex items-center justify-between gap-4">
        <Link href="/" className="block w-fit rounded p-1 focus-visible:outline-2 focus-visible:outline-teal-600" aria-label="HAJIB.AI">
          <Wordmark className="h-[18px] w-auto text-carbon" />
        </Link>
        <form action={signOut} className="flex items-center gap-3 text-sm text-neutral-600">
          <span className="hidden sm:inline" dir="ltr">{email}</span>
          <button className="underline underline-offset-2 hover:text-carbon">{t("account.signOut")}</button>
        </form>
      </div>
      {children}
    </main>
  );
}

function Step({ n, t, title, done, open, summary, skipped, children }: {
  n: number; t: T; title: string; done: boolean; open: boolean; summary: string; skipped?: boolean; children: React.ReactNode;
}) {
  return (
    <li className={`${panel} transition-shadow duration-300 ${open ? "border-ink shadow-[0_0_0_1px_var(--color-ink)]" : ""} p-4 sm:p-5`} aria-current={open ? "step" : undefined}>
      <div className="flex items-start gap-4">
        <span
          aria-hidden
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-300 ${
            done ? "bg-teal-500 text-[#04201B]" : open ? "bg-ink text-white" : "bg-canvas text-neutral-600"
          }`}
        >
          {done ? (
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
              <path className="hj-draw" d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          ) : skipped ? "-" : n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className={`font-semibold leading-8 ${!open && !done ? "text-neutral-600" : ""}`}>
            {title} <span className="sr-only">{done ? t("onb.sr.done") : open ? t("onb.sr.current") : skipped ? t("onb.sr.skipped") : t("onb.sr.notStarted")}</span>
          </h2>
          {(done || skipped) && summary && !open ? <p className="truncate text-sm text-neutral-600" dir="auto">{summary}</p> : null}
          {open ? <div className="hj-enter mt-3">{children}</div> : null}
        </div>
      </div>
    </li>
  );
}

function Field({ id, label: text, hint, ltr, ...rest }: { id: string; label: string; hint?: string; ltr?: boolean } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className={label}>{text}</label>
      <input id={id} name={id} required maxLength={120} dir={ltr ? "ltr" : "auto"} className={`${input} mt-1 h-12`} {...rest} />
      {hint ? <p className="mt-1 text-xs text-neutral-600">{hint}</p> : null}
    </div>
  );
}
