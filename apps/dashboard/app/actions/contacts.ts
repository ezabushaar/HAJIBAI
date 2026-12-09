"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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
  redirect("/dashboard/contacts");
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

const STAGES = new Set(["new", "lead", "customer", "vip", "lost"]);
const text = (formData: FormData, name: string, max: number) => String(formData.get(name) ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// The full contact card: name, email, company, stage, labels and the next follow-up.
export async function saveContact(formData: FormData) {
  const { supabase, org } = await manager();
  const id = String(formData.get("id") ?? "");
  const stage = String(formData.get("stage") ?? "new");
  const email = text(formData, "email", 254).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`/dashboard/contacts/${id}?error=email`);
  const follow = String(formData.get("follow_up_on") ?? "");
  const labels = [...new Set(text(formData, "labels", 400).split(",").map((l) => l.trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 10);
  const { error } = await supabase
    .from("callers")
    .update({
      name: text(formData, "name", 120),
      notes: String(formData.get("notes") ?? "").trim().slice(0, 1000),
      email,
      company: text(formData, "company", 120),
      stage: STAGES.has(stage) ? stage : "new",
      labels,
      follow_up_on: /^\d{4}-\d{2}-\d{2}$/.test(follow) ? follow : null,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", org.id)
    .eq("id", id);
  revalidatePath("/dashboard/contacts");
  redirect(`/dashboard/contacts/${id}?${error ? "error=failed" : "saved=contact"}`);
}

// A dated note on a contact. Anyone on the team can add one, as themselves.
export async function addNote(formData: FormData) {
  const { supabase, org, user } = await requireOrg();
  const id = String(formData.get("caller_id") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);
  if (!body) redirect(`/dashboard/contacts/${id}`);
  const { error } = await supabase.from("contact_notes").insert({ organization_id: org.id, caller_id: id, author_id: user.id, body });
  revalidatePath(`/dashboard/contacts/${id}`);
  redirect(`/dashboard/contacts/${id}${error ? "?error=failed" : ""}#timeline`);
}

export async function deleteNote(formData: FormData) {
  const { supabase } = await requireOrg();
  const id = String(formData.get("caller_id") ?? "");
  await supabase.from("contact_notes").delete().eq("id", String(formData.get("note_id") ?? ""));
  revalidatePath(`/dashboard/contacts/${id}`);
  redirect(`/dashboard/contacts/${id}#timeline`);
}

// A contact added by hand, before they ever call.
export async function addContact(formData: FormData) {
  const { supabase, org } = await manager();
  const raw = String(formData.get("phone") ?? "").replace(/[^\d+]/g, "");
  const e164 = raw.startsWith("+") ? raw : raw.length === 10 ? `+1${raw}` : raw.length === 11 && raw.startsWith("1") ? `+${raw}` : `+${raw}`;
  const { data, error } = await supabase.rpc("add_contact", { p_org: org.id, p_e164: e164, p_name: text(formData, "name", 120) });
  if (error || !data) redirect(`/dashboard/contacts?error=${error?.code === "22023" ? "phone" : "failed"}`);
  revalidatePath("/dashboard/contacts");
  redirect(`/dashboard/contacts/${data}`);
}
