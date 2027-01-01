"use server";

import { redirect } from "next/navigation";
import { needsCheckout, type BillingState } from "@/lib/core/billing";
import { isPlanKey } from "@/lib/core/plans";
import { createCheckoutUrl, createPortalUrl, type PortalFlow } from "@/lib/server/stripe";
import { redactKeys } from "@/lib/core/redact";
import { integrationStatus } from "@/lib/server/env";

// Stripe's reason goes to the server log (keys hidden) so a failed checkout can be traced.
function logStripe(where: string, orgId: string) {
  return (e: unknown) => {
    console.error(`[billing] ${where} failed for org ${orgId}: ${redactKeys(e instanceof Error ? e.message : String(e))}`);
    return null;
  };
}
import { canManage, requireOrg } from "@/lib/supabase/server";

const back = (formData: FormData) => (formData.get("from") === "billing" ? "/dashboard/billing" : "/onboarding");

export async function startCheckout(formData: FormData) {
  const from = back(formData);
  const { supabase, user, org } = await requireOrg();
  if (!canManage(org.role)) redirect(`${from}?error=role`);
  const { data: allowed } = await supabase.rpc("rate_limit_hit", { p_action: "checkout" });
  if (!allowed) redirect(`${from}?error=rate`);
  const { data: billing } = await supabase
    .from("billing_accounts")
    .select("plan, status, stripe_customer_id")
    .maybeSingle();
  // Never open a second subscription for an organization that already has one.
  if (!billing || !needsCheckout(billing as BillingState)) redirect(from);
  const url = await createCheckoutUrl({
    organizationId: org.id,
    email: user.email ?? null,
    customerId: (billing.stripe_customer_id as string | null) ?? null,
    plan: isPlanKey(formData.get("plan")) ? (formData.get("plan") as "lite" | "starter" | "growth" | "pro") : null,
  }).catch(logStripe("checkout", org.id));
  // Billing switched on but Stripe refused: say so, rather than "not open yet".
  if (!url) redirect(`${from}?error=${integrationStatus().billingReady ? "billing_failed" : "billing_closed"}`);
  redirect(url);
}

export async function openPortal(formData?: FormData) {
  const { supabase, org } = await requireOrg();
  if (!canManage(org.role)) redirect("/dashboard/billing?error=role");
  const { data: billing } = await supabase.from("billing_accounts").select("stripe_customer_id, stripe_subscription_id").maybeSingle();
  const customerId = billing?.stripe_customer_id as string | null | undefined;
  if (!customerId) redirect("/dashboard/billing");
  // Straight to one Stripe step when a button asks for it: the card form, or a plan switch.
  const want = String(formData?.get("flow") ?? "");
  const plan = String(formData?.get("plan") ?? "");
  const sub = billing?.stripe_subscription_id as string | null | undefined;
  const flow: PortalFlow | undefined =
    want === "card" ? { type: "update_card" } : want === "plan" && isPlanKey(plan) && sub ? { type: "plan", plan, subscriptionId: sub } : undefined;
  const url = await createPortalUrl(customerId, flow).catch(logStripe("billing portal", org.id));
  if (!url) redirect(`/dashboard/billing?error=${integrationStatus().billingReady ? "billing_failed" : "billing_closed"}`);
  redirect(url);
}
