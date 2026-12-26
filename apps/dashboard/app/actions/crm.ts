"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminDb } from "@/lib/server/admin-db";
import { sealToken } from "@/lib/server/calendar";
import { canManage, requireOrg } from "@/lib/supabase/server";

const PAGE = "/dashboard/integrations";

// Saves a CRM token the owner pasted from their own CRM. It is encrypted at once and never shown again.
export async function connectCrm(formData: FormData) {
  const { org } = await requireOrg();
  if (!canManage(org.role)) redirect(`${PAGE}?error=role#crm`);
  const kind = String(formData.get("kind") ?? "");
  const token = String(formData.get("token") ?? "").trim();
  const ref = String(formData.get("account_ref") ?? "").trim().slice(0, 80);
  if ((kind !== "hubspot" && kind !== "gohighlevel") || token.length < 10 || token.length > 2000) redirect(`${PAGE}?error=crm#crm`);
  if (kind === "gohighlevel" && !/^[A-Za-z0-9]{8,40}$/.test(ref)) redirect(`${PAGE}?error=crm_location#crm`);
  const { error } = await adminDb()
    .from("crm_connections")
    .upsert({ organization_id: org.id, kind, token_enc: sealToken(token), account_ref: ref, enabled: true, last_error: null });
  if (error) redirect(`${PAGE}?error=failed#crm`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=crm#crm`);
}

export async function disconnectCrm(formData: FormData) {
  const { org } = await requireOrg();
  if (!canManage(org.role)) redirect(`${PAGE}?error=role#crm`);
  await adminDb().from("crm_connections").delete().eq("organization_id", org.id).eq("kind", String(formData.get("kind") ?? ""));
  revalidatePath(PAGE);
  redirect(`${PAGE}#crm`);
}
