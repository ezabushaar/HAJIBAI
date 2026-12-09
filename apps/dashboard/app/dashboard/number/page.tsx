import Link from "next/link";
import { purchaseNumber } from "@/app/actions/number";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, input, label, link, panel } from "@/components/ui";
import { canBuyNumber } from "@/lib/core/billing";
import { forwardingCodes } from "@/lib/core/forwarding";
import { formatPhone, isUsLocalE164, parseAreaCode, parseState, US_STATES } from "@/lib/core/phone";
import type { AvailableNumber } from "@/lib/core/twilio";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { rich } from "@/lib/i18n/rich";
import { integrationStatus } from "@/lib/server/env";
import { numberSearchReady, numberSetupReady, searchNumbers } from "@/lib/server/provisioning";
import { loadSetup } from "@/lib/setup";
import { canManage, requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("number.title") };
}

type Params = { area?: string; state?: string; confirm?: string; error?: string; done?: string };

export default async function NumberPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const setup = await loadSetup(supabase);
  const manager = canManage(org.role);

  if (setup.number) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t("number.title")}</h1>
        {sp.done ? <Notice tone="ok">{t("number.connected")}</Notice> : null}
        <div className={`${panel} p-5`}>
          <div className="text-xs text-slate">{t("number.line")}</div>
          <div className="mt-1 font-mono text-3xl font-medium tabular-nums tracking-[-0.02em]">{ltr(formatPhone(setup.number))}</div>
        </div>
        <div className="max-w-2xl space-y-2 text-sm text-neutral-600">
          {integrationStatus().voiceServiceLive ? (
            <p>{t("number.liveNote")}</p>
          ) : (
            <p>{t("number.offNote")}</p>
          )}
          <p>{t("number.forwardNote")}</p>
          {!setup.steps.live ? (
            <p>{rich(t("number.approveRest"), { link: <Link href="/dashboard/settings" className={link}>{t("number.approveLink")}</Link> })}</p>
          ) : null}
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

  const heading = <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t("number.choose")}</h1>;

  if (setup.openOrder) {
    return (
      <section className="space-y-4">
        {heading}
        <FormError code={sp.error} locale={locale} />
        <Notice tone="warn">{t("number.reserved", { number: ltr(formatPhone(setup.openOrder.e164)) })}</Notice>
        {manager ? (
          <form action={purchaseNumber}>
            <input type="hidden" name="e164" value={setup.openOrder.e164} />
            <SubmitButton className={btn} pendingText={t("number.connecting")}>{t("number.finish")}</SubmitButton>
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
          <Notice>{t("number.pilot")}</Notice>
        ) : (
          <>
            <Notice>{t("number.needsSubscription")}</Notice>
            <Link href="/dashboard/billing" className={btn}>{t("number.toBilling")}</Link>
          </>
        )}
      </section>
    );
  }

  if (!numberSetupReady() || !numberSearchReady()) {
    return (
      <section className="space-y-4">
        {heading}
        <Notice>{t("number.notOpen")}</Notice>
      </section>
    );
  }

  if (!manager) {
    return (
      <section className="space-y-4">
        {heading}
        <Notice>{t("number.onlyManager")}</Notice>
      </section>
    );
  }

  const confirm = sp.confirm && isUsLocalE164(sp.confirm) ? sp.confirm : null;
  if (confirm) {
    return (
      <section className="space-y-4">
        {heading}
        <div className={`${panel} max-w-xl p-5`}>
          <div className="text-sm text-neutral-600">{t("number.picked")}</div>
          <div className="mt-1 font-mono text-3xl font-medium tabular-nums tracking-[-0.02em]">{ltr(formatPhone(confirm))}</div>
          <p className="mt-3 text-sm text-neutral-600">{t("number.confirmNote")}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <form action={purchaseNumber}>
              <input type="hidden" name="e164" value={confirm} />
              <SubmitButton className={btn} pendingText={t("number.settingUp")}>{t("number.confirm")}</SubmitButton>
            </form>
            <Link href="/dashboard/number" className={btnQuiet}>{t("number.pickDifferent")}</Link>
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
      searchError = t("number.areaInvalid");
    } else {
      const { data: allowed } = await supabase.rpc("rate_limit_hit", { p_action: "number_search" });
      if (!allowed) {
        searchError = t("number.tooMany");
      } else {
        try {
          results = await searchNumbers({ areaCode, state });
        } catch {
          searchError = t("number.searchDown");
        }
      }
    }
  }

  return (
    <section className="space-y-5">
      {heading}
      <p className="max-w-2xl text-sm text-neutral-600">{t("number.searchIntro")}</p>
      <FormError code={sp.error} locale={locale} />
      <form method="get" className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="area" className={label}>{t("number.areaCode")}</label>
          <input id="area" name="area" inputMode="numeric" maxLength={5} placeholder="317" defaultValue={sp.area ?? ""} className={`${input} mt-1 w-28`} />
        </div>
        <div>
          <label htmlFor="state" className={label}>{t("number.state")}</label>
          <select id="state" name="state" defaultValue={state ?? ""} className={`${input} mt-1 w-28`}>
            <option value="">{t("number.any")}</option>
            {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <button className={btnQuiet}>{t("number.search")}</button>
      </form>
      {searchError ? <Notice tone="bad">{searchError}</Notice> : null}
      {searched && !searchError && !results.length ? (
        <Notice>{t("number.noResults")}</Notice>
      ) : null}
      {results.length ? (
        <ul className={`${panel} divide-y divide-neutral-200`}>
          {results.map((n) => (
            <li key={n.e164} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <span>
                <span className="font-mono font-medium tabular-nums">{ltr(n.display)}</span>
                <span className="ms-3 text-sm text-neutral-600">{[n.locality, n.region].filter(Boolean).join(", ")}</span>
              </span>
              <Link href={`/dashboard/number?confirm=${encodeURIComponent(n.e164)}`} className={btnQuiet}>{t("number.chooseOne")}</Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
