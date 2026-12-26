"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { provisionNumber } from "@/lib/core/provisioning";
import { featureOn } from "@/lib/server/platform";
import { provisionDeps } from "@/lib/server/provisioning";
import { after } from "next/server";
import { autoE911 } from "@/lib/server/phone";
import { canManage, requireOrg } from "@/lib/supabase/server";

// Buys the chosen number and connects it. Every rule (subscription, one number per organization,
// platform cap, the owner's on/off switch) is checked on the server before any money is spent.
export async function purchaseNumber(formData: FormData) {
  const { supabase, user, org } = await requireOrg();
  if (!canManage(org.role)) redirect("/dashboard/number?error=role");
  if (!(await featureOn(supabase, org.id, "number_purchase"))) redirect("/dashboard/number?error=feature_off");
  const e164 = String(formData.get("e164") ?? "");
  // Which carrier offered the number (set by the search). Anything else means Twilio.
  const carrier = String(formData.get("via") ?? "") === "telnyx" ? "telnyx" : "twilio";
  // A direct number for one team member, or the business's main number.
  const forUser = String(formData.get("for") ?? "");
  const kind = /^[0-9a-f-]{36}$/i.test(forUser) ? "direct" : "main";
  const back = kind === "direct" ? `&for=${forUser}` : "";
  const { data: allowed } = await supabase.rpc("rate_limit_hit", { p_action: "number_purchase" });
  if (!allowed) redirect("/dashboard/number?error=rate");
  const deps = provisionDeps();
  if (!deps) redirect("/dashboard/number?error=disabled");

  // 911 needs the business's street address. It is asked for on the same screen and saved before
  // anything is bought, so a bad address never leaves a paid number without 911.
  const { count: places } = await supabase
    .from("emergency_locations").select("id", { count: "exact", head: true }).eq("organization_id", org.id).is("owned_by", null);
  if (!places) {
    const v = (k: string) => String(formData.get(k) ?? "").trim();
    const { error } = await supabase.rpc("add_emergency_location", {
      p_org: org.id, p_label: "Business", p_street: v("street"), p_detail: v("detail"), p_city: v("city"),
      p_state: v("state").toUpperCase(), p_postal: v("postal"), p_personal: false,
    });
    if (error) redirect(`/dashboard/number?confirm=${encodeURIComponent(e164)}${carrier === "telnyx" ? "&via=telnyx" : ""}&error=address${back}`);
  }

  let outcome: string;
  try {
    const result = await provisionNumber(deps, { organizationId: org.id, userId: user.id, e164, kind, forUser: kind === "direct" ? forUser : null, carrier });
    outcome = result.ok ? "done=1" : `error=${result.reason}`;
    // The new number is registered for 911 at the business address, under the business's name.
    if (result.ok) {
      const orgId = org.id;
      after(() => autoE911(orgId).then(() => undefined).catch(() => undefined));
    }
  } catch (e) {
    console.error("number setup failed", org.id, e instanceof Error ? e.message : "unknown error");
    outcome = "error=unexpected";
  }
  revalidatePath("/dashboard", "layout");
  // A direct number lands back on Team phone settings, where it now shows on that person's line.
  if (kind === "direct" && outcome === "done=1") redirect("/dashboard/settings/phone?saved=1");
  redirect(`/dashboard/number?${outcome}${back}`);
}
