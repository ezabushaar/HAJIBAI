"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionErrorCode, UUID_RE } from "@/lib/core/admin";
import { checkPlanMinutesAction, checkUsageAction } from "@/lib/core/usage";
import { adminGate, serverDbReady } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";

// Staff controls for included minutes. Same pattern as the other admin actions: check the caller,
// check the input, call one database function that changes the row and writes the audit event.
// Nothing here touches Stripe, prices or plans.

// Raise (or reset) one organization's cap and choose what happens at the limit.
export async function adminUsageAction(formData: FormData) {
  const gate = await adminGate("account");
  const orgId = String(formData.get("org") ?? "");
  if (!UUID_RE.test(orgId)) redirect("/admin/orgs");
  // Own parameter names, so the page's other forms do not show these messages too.
  const back = (q: string) => redirect(`/admin/orgs/${orgId}?${q}#usage`);
  if (!gate.ok) return back(`usage_error=${gate.code}`);
  const { user } = gate;
  if (!serverDbReady()) back("usage_error=no_db");

  const checked = checkUsageAction({
    minutes: formData.get("minutes"),
    at_limit: formData.get("at_limit"),
    note: formData.get("note"),
    confirm: formData.get("confirm"),
  });
  if (!checked.ok) back(`usage_error=${checked.error}`);
  if (!checked.ok) return;
  const a = checked.value;
  const { error } = await adminDb().rpc("admin_set_usage", {
    p_org: orgId,
    p_minutes_override: a.minutes,
    p_at_limit: a.atLimit,
    p_actor: user.id,
    p_note: a.note,
  });
  if (error) back(`usage_error=${actionErrorCode(error.code)}`);
  revalidatePath("/admin", "layout");
  back("usage_done=1");
}

// Included minutes for a whole plan. Empty means no cap for that plan.
export async function adminPlanMinutesAction(formData: FormData) {
  const gate = await adminGate("settings");
  const back = (q: string) => redirect(`/admin/status?${q}#allowances`);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  if (!serverDbReady()) back("error=no_db");
  const checked = checkPlanMinutesAction({
    plan: formData.get("plan"),
    minutes: formData.get("minutes"),
    note: formData.get("note"),
    confirm: formData.get("confirm"),
  });
  if (!checked.ok) back(`error=${checked.error}`);
  if (!checked.ok) return;
  const a = checked.value;
  const { error } = await adminDb().rpc("admin_set_plan_minutes", {
    p_plan: a.plan,
    p_minutes: a.minutes,
    p_actor: user.id,
    p_note: a.note,
  });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  revalidatePath("/admin", "layout");
  back("done=allowance");
}
