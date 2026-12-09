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
