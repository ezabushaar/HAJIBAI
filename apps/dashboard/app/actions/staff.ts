"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ruleInput, staffInput } from "@/lib/core/staff";
import { canManage, requireOrg } from "@/lib/supabase/server";

const STAFF = "/dashboard/settings/staff";

async function manager() {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${STAFF}?error=role`);
  return ctx;
}

const done = (saved?: string) => {
  revalidatePath(STAFF);
  redirect(saved ? `${STAFF}?saved=${saved}` : STAFF);
};

export async function addStaff(formData: FormData) {
  const { supabase, org } = await manager();
  const input = staffInput(formData);
  if (!input) redirect(`${STAFF}?error=staff`);
  const { error } = await supabase.from("contacts").insert({ organization_id: org.id, ...input, active: true });
  if (error) redirect(`${STAFF}?error=failed`);
  done("staff");
}

export async function setStaffState(formData: FormData) {
  const { supabase, org } = await manager();
  const field = String(formData.get("field"));
  if (field !== "active" && field !== "approved") redirect(`${STAFF}?error=failed`);
  await supabase
    .from("contacts")
    .update({ [field]: formData.get("value") === "true" })
    .eq("organization_id", org.id)
    .eq("id", String(formData.get("id")));
  done();
}

export async function removeStaff(formData: FormData) {
  const { supabase, org } = await manager();
  const id = String(formData.get("id"));
  // A rule that names this person keeps working for the others on it.
  const { data: rules } = await supabase.from("routing_rules").select("id, contact_ids").contains("contact_ids", [id]);
  for (const rule of rules ?? []) {
    const left = (rule.contact_ids as string[]).filter((c) => c !== id);
    if (left.length) await supabase.from("routing_rules").update({ contact_ids: left }).eq("id", rule.id);
    else await supabase.from("routing_rules").delete().eq("id", rule.id);
  }
  await supabase.from("contacts").delete().eq("organization_id", org.id).eq("id", id);
  done();
}

export async function addRule(formData: FormData) {
  const { supabase, org } = await manager();
  const { data: windows } = await supabase.from("hours_windows").select("label");
  const schedules = [...new Set((windows ?? []).map((w) => String(w.label)))];
  const input = ruleInput(formData, schedules);
  if (!input) redirect(`${STAFF}?error=rule`);
  const { error } = await supabase.from("routing_rules").insert({ organization_id: org.id, ...input });
  if (error) redirect(`${STAFF}?error=failed`);
  done("rule");
}

export async function removeRule(formData: FormData) {
  const { supabase, org } = await manager();
  await supabase.from("routing_rules").delete().eq("organization_id", org.id).eq("id", String(formData.get("id")));
  done();
}
