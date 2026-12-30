import { NoAccess } from "@/components/no-access";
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
import { PlanCards, planName } from "@/components/plan-cards";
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

export default async function Billing({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const sp = await searchParams;
  const { supabase, org } = await requireOrg();
  const { t, locale } = await getT();
  const [setup, price, usage] = await Promise.all([loadSetup(supabase), planPrice(), loadUsage(supabase, org.id)]);
  const billing = setup.billing;
  const manager = canManage(org.role);
  const ready = integrationStatus().billingReady;
  return (
    <section className="space-y-6">
      <h1 className="text-[1.875rem] font-medium leading-tight tracking-[-0.035em] sm:text-[2.25rem]">{t("billing.title")}</h1>
      {planName(billing?.plan, locale) ? (
        <p className="text-[15px] text-neutral-700">{t("billing.yourPlan", { plan: planName(billing?.plan, locale) ?? "" })}</p>
      ) : null}
      <div className="max-w-2xl space-y-4">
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
          {sp.done === "card" ? <p role="status" className="hj-pop text-sm text-mint-ink">{t("billing.done.card")}</p> : null}
          {sp.done === "plan" ? <p role="status" className="hj-pop text-sm text-mint-ink">{t("billing.done.plan")}</p> : null}
          {!manager ? <NoAccess who="admin" /> : null}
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
            <div className="flex flex-wrap gap-2">
              <form action={openPortal}>
                <input type="hidden" name="flow" value="card" />
                <SubmitButton className={billing.status === "past_due" ? btn : btnQuiet} pendingText={t("billing.opening")}>{t("billing.updateCard")}</SubmitButton>
              </form>
              <form action={openPortal}>
                <SubmitButton className={btnQuiet} pendingText={t("billing.opening")}>{t("billing.portal")}</SubmitButton>
              </form>
            </div>
          ) : null}
        </div>
      )}
      </div>
      {billing?.plan !== "pilot" ? (
        <section aria-labelledby="plans-title" className="space-y-4">
          <h2 id="plans-title" className="text-xl font-medium tracking-[-0.02em]">{t("billing.plansTitle")}</h2>
          <PlanCards
            locale={locale}
            current={billing?.plan}
            action={(plan) => {
              const paying = billing?.plan !== "trial" && (billing?.status === "active" || billing?.status === "past_due");
              if (!manager) return null;
              if (paying) {
                if (plan === billing?.plan) return null;
                return (
                  <form action={openPortal}>
                    <input type="hidden" name="flow" value="plan" />
                    <input type="hidden" name="plan" value={plan} />
                    <SubmitButton className={`${btnQuiet} w-full`} pendingText={t("billing.opening")}>{t("billing.switchPlan")}</SubmitButton>
                  </form>
                );
              }
              return ready ? (
                <form action={startCheckout}>
                  <input type="hidden" name="from" value="billing" />
                  <input type="hidden" name="plan" value={plan} />
                  <SubmitButton className={`${btn} w-full`} pendingText={t("billing.openingCheckout")}>{t("billing.choosePlan")}</SubmitButton>
                </form>
              ) : (
                <span className={`${btnQuiet} w-full cursor-not-allowed opacity-60`} aria-disabled="true">{t("billing.plansSoon")}</span>
              );
            }}
          />
        </section>
      ) : null}
      <div className="max-w-2xl">
        <UsagePanel usage={usage} locale={locale} />
      </div>
    </section>
  );
}
