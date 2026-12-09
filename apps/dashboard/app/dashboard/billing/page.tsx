import type { Metadata } from "next";
import { openPortal, startCheckout } from "@/app/actions/billing";
import { SubmitButton } from "@/components/submit-button";
import { FormError, Notice } from "@/components/notice";
import { btn, btnQuiet, panel } from "@/components/ui";
import { integrationStatus } from "@/lib/server/env";
import { planPrice } from "@/lib/server/stripe";
import { loadSetup } from "@/lib/setup";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { UsagePanel } from "@/components/usage";
import { loadUsage } from "@/lib/usage";

export const metadata: Metadata = { title: "Billing" };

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
  const [setup, price, usage] = await Promise.all([loadSetup(supabase), planPrice(), loadUsage(supabase, org.id)]);
  const billing = setup.billing;
  const manager = canManage(org.role);
  const ready = integrationStatus().billingReady;
  return (
    <section className="max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-[-0.02em]">Billing</h1>
      <FormError code={sp.error} />
      {billing?.plan === "pilot" ? (
        <Notice>Your organization is on the pilot plan. There is nothing to pay here.</Notice>
      ) : setup.trial.onTrial && setup.trial.active ? (
        <div className={`${panel} space-y-2 p-5`}>
          <div className="text-sm text-neutral-600">Subscription</div>
          <div className="text-lg font-semibold">Free trial</div>
          <p className="text-sm text-neutral-600">
            {setup.trial.daysLeft} days and {setup.trial.callsLeft} of {setup.trial.callLimit} calls left
            {setup.trial.endsAt ? `, until ${new Date(setup.trial.endsAt).toLocaleDateString("en-US", { dateStyle: "long" })}` : ""}.
            Calls stop being answered when either runs out, unless you subscribe.
          </p>
          {price ? <p className="text-sm text-neutral-600">After the trial: {price.amountLabel} per {price.interval}.</p> : null}
          {manager && ready ? (
            <form action={startCheckout}>
              <input type="hidden" name="from" value="billing" />
              <SubmitButton className={btn} pendingText="Opening checkout...">Subscribe now</SubmitButton>
            </form>
          ) : null}
        </div>
      ) : (
        <div className={`${panel} space-y-3 p-5`}>
          <div>
            <div className="text-sm text-neutral-600">Subscription</div>
            <div className="mt-1 text-lg font-semibold">
              {setup.trial.onTrial ? "Free trial ended" : STATUS_TEXT[billing?.status ?? "none"] ?? billing?.status}
            </div>
          </div>
          {price ? <p className="text-sm text-neutral-600">{price.productName ?? "HAJIB.AI receptionist"}: {price.amountLabel} per {price.interval}.</p> : null}
          {billing?.current_period_end ? (
            <p className="text-sm text-neutral-600">
              {billing.cancel_at_period_end ? "Ends on" : "Renews on"}{" "}
              {new Date(billing.current_period_end).toLocaleDateString("en-US", { dateStyle: "long" })}.
            </p>
          ) : null}
          {billing?.status === "past_due" ? (
            <Notice tone="warn">The last payment did not go through. Update your card to keep your line answered.</Notice>
          ) : null}
          {!manager ? <p className="text-sm text-neutral-600">Only an owner or admin can change billing.</p> : null}
          {manager && setup.needsCheckout ? (
            ready ? (
              <form action={startCheckout}>
                <input type="hidden" name="from" value="billing" />
                <SubmitButton className={btn} pendingText="Opening checkout...">Subscribe</SubmitButton>
              </form>
            ) : (
              <Notice>Billing is not open yet. Nothing is charged until it is.</Notice>
            )
          ) : null}
          {manager && billing?.stripe_customer_id ? (
            <form action={openPortal}>
              <SubmitButton className={btnQuiet} pendingText="Opening...">Manage card, invoices and cancellation</SubmitButton>
            </form>
          ) : null}
        </div>
      )}
      <UsagePanel usage={usage} />
    </section>
  );
}
