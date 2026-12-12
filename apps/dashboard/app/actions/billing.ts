"use server";

import { redirect } from "next/navigation";
import { needsCheckout, type BillingState } from "@/lib/core/billing";
import { isPlanKey } from "@/lib/core/plans";
import { createCheckoutUrl, createPortalUrl } from "@/lib/server/stripe";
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
    plan: isPlanKey(formData.get("plan")) ? (formData.get("plan") as "starter" | "growth" | "pro") : null,
  }).catch(() => null);
  if (!url) redirect(`${from}?error=billing_closed`);
  redirect(url);
}

export async function openPortal() {
  const { supabase, org } = await requireOrg();
  if (!canManage(org.role)) redirect("/dashboard/billing?error=role");
  const { data: billing } = await supabase.from("billing_accounts").select("stripe_customer_id").maybeSingle();
  const customerId = billing?.stripe_customer_id as string | null | undefined;
  if (!customerId) redirect("/dashboard/billing");
  const url = await createPortalUrl(customerId).catch(() => null);
  if (!url) redirect("/dashboard/billing?error=billing_closed");
  redirect(url);
}
