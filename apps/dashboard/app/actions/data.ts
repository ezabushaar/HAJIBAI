"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManage, requireOrg } from "@/lib/supabase/server";

const PAGE = "/dashboard/account/data";

// How long calls and messages are kept. Owners and admins only; the database checks it again.
export async function saveRetention(formData: FormData) {
  const { supabase, org } = await requireOrg();
  if (!canManage(org.role)) redirect(`${PAGE}?error=role`);
  const raw = String(formData.get("days") ?? "");
  const days = raw === "" ? null : Number(raw);
  if (days !== null && (!Number.isInteger(days) || days < 30 || days > 3650)) redirect(`${PAGE}?error=days`);
  const { error } = await supabase.rpc("set_retention", { p_org: org.id, p_days: days });
  if (error) redirect(`${PAGE}?error=${error.code === "42501" ? "role" : "failed"}`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=retention`);
}

// Asks to delete the whole account. Nothing is deleted for 7 days, and it can be undone until then.
export async function requestDeletion(formData: FormData) {
  const { supabase, org } = await requireOrg();
  if (org.role !== "owner") redirect(`${PAGE}?error=owner`);
  if (String(formData.get("confirm_name") ?? "").trim() !== org.name.trim()) redirect(`${PAGE}?error=name`);
  const { error } = await supabase.rpc("request_org_deletion", { p_org: org.id });
  if (error) {
    const code = error.code === "55000" ? (/number/.test(error.message) ? "has_number" : "has_plan") : error.code === "42501" ? "owner" : "failed";
    redirect(`${PAGE}?error=${code}`);
  }
  revalidatePath("/dashboard", "layout");
  redirect(`${PAGE}?done=deletion`);
}

export async function cancelDeletion() {
  const { supabase, org } = await requireOrg();
  if (org.role !== "owner") redirect(`${PAGE}?error=owner`);
  const { error } = await supabase.rpc("cancel_org_deletion", { p_org: org.id });
  if (error) redirect(`${PAGE}?error=failed`);
  revalidatePath("/dashboard", "layout");
  redirect(`${PAGE}?done=kept`);
}
