"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formProblems, readForm } from "@/lib/core/text-registration";
import { requireAdmin } from "@/lib/server/admin";
import { declineRequest, fileBrand, refreshRegistration } from "@/lib/server/text-registration";
import { config } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

const onHold = () => !config().textingFeature;

const PAGE = "/dashboard/settings/calls";

// The business saves its details, or saves and sends them to HAJIB for approval.
export async function saveTextRegistration(formData: FormData) {
  if (onHold()) redirect("/dashboard");
  const { supabase, org } = await requireOrg();
  if (!canManage(org.role)) redirect(`${PAGE}?error=role#texting-registration`);
  const form = readForm((k) => formData.get(k));
  const send = formData.get("intent") === "send";
  const problems = send ? formProblems(form) : [];
  // With a mistake, what they typed is kept as a draft and the fields to fix are marked.
  const { error } = await supabase.rpc("save_text_registration", { p: { ...form, organization_id: org.id }, p_request: send && !problems.length });
  if (!error && problems.length) {
    revalidatePath(PAGE);
    redirect(`${PAGE}?reg_problem=${problems.join(",")}#texting-registration`);
  }
  revalidatePath(PAGE);
  if (error) redirect(`${PAGE}?error=${error.code === "55000" ? "reg_locked" : error.code === "PGRST202" ? "reg_not_ready" : "failed"}#texting-registration`);
  redirect(`${PAGE}?saved=${send ? "reg_sent" : "reg_saved"}#texting-registration`);
}

// Anyone on the team can ask for a fresh status.
export async function checkTextRegistration() {
  if (onHold()) redirect("/dashboard");
  const { org } = await requireOrg();
  await refreshRegistration(org.id);
  revalidatePath(PAGE);
  redirect(`${PAGE}#texting-registration`);
}

// HAJIB platform admins only: approve and file, decline, or check a business's status.
export async function adminFileRegistration(formData: FormData) {
  if (onHold()) redirect("/dashboard");
  const { user } = await requireAdmin();
  const id = String(formData.get("org") ?? "");
  const r = await fileBrand(id, user.email ?? "admin");
  revalidatePath("/admin/texting");
  redirect(`/admin/texting?${r.ok ? "done=filed" : `error=${r.reason}`}`);
}

export async function adminDeclineRegistration(formData: FormData) {
  if (onHold()) redirect("/dashboard");
  const { user } = await requireAdmin();
  await declineRequest(String(formData.get("org") ?? ""), String(formData.get("reason") ?? "").trim(), user.email ?? "admin");
  revalidatePath("/admin/texting");
  redirect("/admin/texting?done=declined");
}

export async function adminCheckRegistration(formData: FormData) {
  if (onHold()) redirect("/dashboard");
  await requireAdmin();
  await refreshRegistration(String(formData.get("org") ?? ""));
  revalidatePath("/admin/texting");
  redirect("/admin/texting");
}
