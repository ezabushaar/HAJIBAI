"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { contactTags } from "@/lib/core/lists";
import { canManage, requireOrg } from "@/lib/supabase/server";

async function manager() {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) throw new Error("Only an owner or admin can change contacts.");
  return ctx;
}

export async function saveCaller(formData: FormData) {
  const { supabase, org } = await manager();
  const id = String(formData.get("id"));
  const change: { name: string; notes: string; tags?: string[] } = {
    name: String(formData.get("name") ?? "").trim().slice(0, 120),
    notes: String(formData.get("notes") ?? "").trim().slice(0, 1000),
  };
  // Older forms have no tags field; leave the saved tags alone then.
  if (formData.has("tags")) change.tags = contactTags(String(formData.get("tags") ?? ""));
  await supabase.from("callers").update(change).eq("organization_id", org.id).eq("id", id);
  revalidatePath("/dashboard/contacts", "layout");
}

export async function removeCaller(formData: FormData) {
  const { supabase, org } = await manager();
  await supabase.from("callers").delete().eq("organization_id", org.id).eq("id", String(formData.get("id")));
  revalidatePath("/dashboard/contacts", "layout");
  if (formData.get("back") === "list") redirect("/dashboard/contacts");
}
