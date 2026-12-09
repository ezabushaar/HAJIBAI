"use server";

import { revalidatePath } from "next/cache";
import { canManage, requireOrg } from "@/lib/supabase/server";

async function manager() {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) throw new Error("Only an owner or admin can change contacts.");
  return ctx;
}

export async function saveCaller(formData: FormData) {
  const { supabase, org } = await manager();
  await supabase
    .from("callers")
    .update({
      name: String(formData.get("name") ?? "").trim().slice(0, 120),
      notes: String(formData.get("notes") ?? "").trim().slice(0, 1000),
    })
    .eq("organization_id", org.id)
    .eq("id", String(formData.get("id")));
  revalidatePath("/dashboard/contacts");
}

export async function removeCaller(formData: FormData) {
  const { supabase, org } = await manager();
  await supabase.from("callers").delete().eq("organization_id", org.id).eq("id", String(formData.get("id")));
  revalidatePath("/dashboard/contacts");
}

// "OK for AI to call": the owner's note that this person agreed to calls from the receptionist.
// Saved with who and when by the database function, which checks the organization again.
export async function setAiConsent(formData: FormData) {
  const { supabase, org } = await manager();
  const e164 = String(formData.get("e164") ?? "");
  if (!/^\+[1-9]\d{6,14}$/.test(e164)) return;
  await supabase.rpc("set_ai_call_consent", { p_org: org.id, p_e164: e164, p_ok: formData.get("ok") === "1" });
  revalidatePath("/dashboard/contacts");
}
