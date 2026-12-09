import { openPortal, startCheckout } from "@/app/actions/billing";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, panel } from "@/components/ui";
import { dateLocale, type Translate } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { integrationStatus } from "@/lib/server/env";
import { planPrice } from "@/lib/server/stripe";
import { loadSetup } from "@/lib/setup";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { UsagePanel } from "@/components/usage";
import { loadUsage } from "@/lib/usage";

export async function generateMetadata() {
  return { title: (await getT()).t("billing.title") };
}

// Stripe gives the interval in English ("month", or "3 months"). A single unit is translated.
const intervalText = (interval: string, t: Translate) => t.maybe(`interval.${interval}`) ?? interval;

const STATUS_TEXT: Record<string, string> = {
  none: "No subscription yet",
  incomplete: "Payment not completed",
  incomplete_expired: "Payment was not completed",
  trialing: "Trial",
  active: "Active",
  past_due: "Payment is overdue",
  unpaid: "Unpaid. Calls are not being answered.",
  canceled: "Canceled. Calls are not being answered.",
  paused: "Paused. Calls are not being answered.",
};

export default async function Billing({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const [setup, price, usage] = await Promise.all([loadSetup(supabase), planPrice(), loadUsage(supabase, org.id)]);
  const billing = setup.billing;
  const manager = canManage(org.role);
  const ready = integrationStatus().billingReady;
  return (
    <section className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">{t("billing.title")}</h1>
      <FormError code={sp.error} locale={locale} />
      {billing?.plan === "pilot" ? (
        <Notice>{t("billing.pilot")}</Notice>
      ) : setup.trial.onTrial && setup.trial.active ? (
        <div className={`${panel} space-y-2 p-5`}>
          <div className="text-sm text-neutral-600">{t("billing.subscription")}</div>
          <div className="text-lg font-semibold">{t("billing.trial")}</div>
          <p className="text-sm text-neutral-600">
            {t("billing.trialLeft", { days: setup.trial.daysLeft, calls: setup.trial.callsLeft, limit: setup.trial.callLimit })}
            {setup.trial.endsAt
              ? t("billing.trialUntil", { date: new Date(setup.trial.endsAt).toLocaleDateString(dateLocale(locale), { dateStyle: "long" }) })
              : ""}
            {t("billing.trialStop")}
          </p>
          {price ? (
            <p className="text-sm text-neutral-600">
              {t("billing.afterTrial", { amount: price.amountLabel, interval: intervalText(price.interval, t) })}
            </p>
          ) : null}
          {manager && ready ? (
            <form action={startCheckout}>
              <input type="hidden" name="from" value="billing" />
              <SubmitButton className={btn} pendingText={t("billing.openingCheckout")}>{t("billing.subscribeNow")}</SubmitButton>
            </form>
          ) : null}
        </div>
      ) : (
        <div className={`${panel} space-y-3 p-5`}>
          <div>
            <div className="text-sm text-neutral-600">{t("billing.subscription")}</div>
            <div className="mt-1 text-lg font-semibold">
              {setup.trial.onTrial
                ? t("billing.trialEnded")
                : (t.maybe(`billing.status.${billing?.status ?? "none"}`) ?? STATUS_TEXT[billing?.status ?? "none"] ?? billing?.status)}
            </div>
          </div>
          {price ? (
            <p className="text-sm text-neutral-600">
              {t("billing.plan", {
                product: price.productName ?? t("billing.product"),
                amount: price.amountLabel,
                interval: intervalText(price.interval, t),
              })}
            </p>
          ) : null}
          {billing?.current_period_end ? (
            <p className="text-sm text-neutral-600">
              {t(billing.cancel_at_period_end ? "billing.endsOn" : "billing.renewsOn", {
                date: new Date(billing.current_period_end).toLocaleDateString(dateLocale(locale), { dateStyle: "long" }),
              })}
            </p>
          ) : null}
          {billing?.status === "past_due" ? (
            <Notice tone="warn">{t("billing.pastDue")}</Notice>
          ) : null}
          {!manager ? <p className="text-sm text-neutral-600">{t("billing.onlyManager")}</p> : null}
          {manager && setup.needsCheckout ? (
            ready ? (
              <form action={startCheckout}>
                <input type="hidden" name="from" value="billing" />
                <SubmitButton className={btn} pendingText={t("billing.openingCheckout")}>{t("billing.subscribe")}</SubmitButton>
              </form>
            ) : (
              <Notice>{t("billing.notOpen")}</Notice>
            )
          ) : null}
          {manager && billing?.stripe_customer_id ? (
            <form action={openPortal}>
              <SubmitButton className={btnQuiet} pendingText={t("billing.opening")}>{t("billing.portal")}</SubmitButton>
            </form>
          ) : null}
        </div>
      )}
      <UsagePanel usage={usage} locale={locale} />
    </section>
  );
}
