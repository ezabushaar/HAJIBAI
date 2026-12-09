"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { provisionNumber } from "@/lib/core/provisioning";
import { featureOn } from "@/lib/server/platform";
import { provisionDeps } from "@/lib/server/provisioning";
import { canManage, requireOrg } from "@/lib/supabase/server";
import { errorText, logError } from "@/lib/server/log";

// Buys the chosen number and connects it. Every rule (subscription, one number per organization,
// platform cap, the owner's on/off switch) is checked on the server before any money is spent.
export async function purchaseNumber(formData: FormData) {
  const { supabase, user, org } = await requireOrg();
  if (!canManage(org.role)) redirect("/dashboard/number?error=role");
  if (!(await featureOn(supabase, org.id, "number_purchase"))) redirect("/dashboard/number?error=feature_off");
  const e164 = String(formData.get("e164") ?? "");
  const { data: allowed } = await supabase.rpc("rate_limit_hit", { p_action: "number_purchase" });
  if (!allowed) redirect("/dashboard/number?error=rate");
  const deps = provisionDeps();
  if (!deps) redirect("/dashboard/number?error=disabled");

  let outcome: string;
  try {
    const result = await provisionNumber(deps, { organizationId: org.id, userId: user.id, e164 });
    outcome = result.ok ? "done=1" : `error=${result.reason}`;
  } catch (e) {
    await logError("number setup failed", { org: org.id, error: errorText(e) });
    outcome = "error=unexpected";
  }
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/number?${outcome}`);
}
