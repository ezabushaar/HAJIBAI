"use server";

import { revalidatePath } from "next/cache";
import { newApiKey } from "@/lib/core/api-key";
import { canManage, requireOrg } from "@/lib/supabase/server";

export type KeyState = { status: "idle" } | { status: "created"; key: string; name: string } | { status: "error"; code: string };

// A new API key, shown once. Only its hash is stored.
export async function createKey(_prev: KeyState, formData: FormData): Promise<KeyState> {
  const { supabase, org } = await requireOrg();
  if (!canManage(org.role)) return { status: "error", code: "role" };
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) return { status: "error", code: "name" };
  const { key, prefix, hash } = newApiKey();
  const { error } = await supabase.rpc("create_api_key", {
    p_org: org.id,
    p_name: name,
    p_prefix: prefix,
    p_hash: hash,
    p_can_write: formData.get("write") === "1",
  });
  if (error) return { status: "error", code: error.code === "54000" ? "too_many" : "failed" };
  revalidatePath("/dashboard/integrations");
  return { status: "created", key, name };
}

export async function revokeKey(formData: FormData) {
  const { supabase, org } = await requireOrg();
  if (!canManage(org.role)) return;
  await supabase.rpc("revoke_api_key", { p_key: String(formData.get("id") ?? "") });
  revalidatePath("/dashboard/integrations");
}
