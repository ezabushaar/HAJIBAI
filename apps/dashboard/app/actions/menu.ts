"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { serviceInput } from "@/lib/core/menu";
import { canManage, requireOrg } from "@/lib/supabase/server";

const MENU = "/dashboard/settings/menu";

async function manager() {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${MENU}?error=role`);
  return ctx;
}

// A service and its price, in the owner's own words. The receptionist quotes them as written.
export async function addService(formData: FormData) {
  const { supabase, org } = await manager();
  const input = serviceInput(formData);
  if (!input) redirect(`${MENU}?error=service`);
  const { count } = await supabase.from("services").select("id", { count: "exact", head: true });
  const { error } = await supabase.from("services").insert({ organization_id: org.id, ...input, position: count ?? 0 });
  if (error) redirect(`${MENU}?error=${error.code === "22023" ? "service_full" : "failed"}`);
  revalidatePath(MENU);
  redirect(MENU);
}

export async function saveService(formData: FormData) {
  const { supabase, org } = await manager();
  const input = serviceInput(formData);
  if (!input) redirect(`${MENU}?error=service`);
  const { error } = await supabase
    .from("services")
    .update({ ...input, active: formData.get("active") === "on", updated_at: new Date().toISOString() })
    .eq("organization_id", org.id)
    .eq("id", String(formData.get("id")));
  if (error) redirect(`${MENU}?error=failed`);
  revalidatePath(MENU);
  redirect(`${MENU}?saved=service`);
}

export async function removeService(formData: FormData) {
  const { supabase, org } = await manager();
  await supabase.from("services").delete().eq("organization_id", org.id).eq("id", String(formData.get("id")));
  revalidatePath(MENU);
  redirect(MENU);
}
