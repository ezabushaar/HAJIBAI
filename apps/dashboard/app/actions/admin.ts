"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionErrorCode, checkAdminAction, subscriptionInForce, UUID_RE } from "@/lib/core/admin";
import { adminGate, serverDbReady } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";

// The four staff actions. Each one checks again that the caller is a platform admin, checks the
// input, and calls one database function that changes the row and writes the audit event together.
// Nothing here touches Stripe, the carrier or the customer.
export async function adminAction(formData: FormData) {
  const gate = await adminGate("account");
  const orgId = String(formData.get("org") ?? "");
  if (!UUID_RE.test(orgId)) redirect("/admin/orgs");
  const back = (q: string) => redirect(`/admin/orgs/${orgId}?${q}#actions`);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  if (!serverDbReady()) back("error=no_db");

  const db = adminDb();
  const [{ data: org }, { data: billing }] = await Promise.all([
    db.from("organizations").select("name").eq("id", orgId).maybeSingle(),
    db.from("billing_accounts").select("status").eq("organization_id", orgId).maybeSingle(),
  ]);
  if (!org) back("error=not_found");

  const checked = checkAdminAction({
    kind: formData.get("kind"),
    days: formData.get("days"),
    extra_calls: formData.get("extra_calls"),
    plan: formData.get("plan"),
    status: formData.get("status"),
    note: formData.get("note"),
    confirm: formData.get("confirm"),
    confirm_name: formData.get("confirm_name"),
    org_name: String(org?.name ?? ""),
    paying: subscriptionInForce(billing?.status ?? null),
  });
  if (!checked.ok) back(`error=${checked.error}`);
  if (!checked.ok) return; // narrows the type; redirect above never returns
  const a = checked.value;

  const call =
    a.kind === "extend_trial"
      ? db.rpc("admin_extend_trial", { p_org: orgId, p_days: a.days, p_extra_calls: a.extraCalls, p_actor: user.id, p_note: a.note })
      : a.kind === "set_plan"
        ? db.rpc("admin_set_plan", { p_org: orgId, p_plan: a.plan, p_trial_days: a.plan === "trial" ? a.trialDays : null, p_actor: user.id, p_note: a.note })
        : db.rpc("admin_set_org_status", { p_org: orgId, p_status: a.status, p_actor: user.id, p_note: a.note });
  const { error } = await call;
  if (error) back(`error=${actionErrorCode(error.code)}`);

  revalidatePath("/admin", "layout");
  const done =
    a.kind === "extend_trial" ? "trial_extended" : a.kind === "set_plan" ? `plan_${a.plan}` : a.status === "disabled" ? "suspended" : "reactivated";
  back(`done=${done}`);
}
