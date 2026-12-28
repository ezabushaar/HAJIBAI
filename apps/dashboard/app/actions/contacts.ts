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

const UUID = /^[0-9a-f-]{36}$/i;

// Merge (design v6): the other numbers become part of the kept contact. Nothing is deleted, and
// each merged number can be split back out from the kept contact's page.
export async function mergeContacts(formData: FormData) {
  const { supabase } = await manager();
  const keep = String(formData.get("keep") ?? "");
  const dups = formData.getAll("dup").map(String).filter((d) => UUID.test(d) && d !== keep).slice(0, 10);
  if (!UUID.test(keep) || !dups.length) redirect("/dashboard/contacts?error=failed");
  for (const dup of dups) {
    const { error } = await supabase.rpc("merge_contacts", { p_keep: keep, p_dup: dup });
    if (error) redirect(`/dashboard/contacts/${keep}?error=${error.code === "PGRST202" ? "mergeNotReady" : "failed"}`);
  }
  revalidatePath("/dashboard/contacts");
  redirect(`/dashboard/contacts/${keep}?saved=merged`);
}

export async function unmergeContact(formData: FormData) {
  const { supabase } = await manager();
  const id = String(formData.get("id") ?? "");
  const back = String(formData.get("back") ?? "");
  if (!UUID.test(id) || !UUID.test(back)) redirect("/dashboard/contacts?error=failed");
  const { error } = await supabase.rpc("unmerge_contact", { p_id: id });
  revalidatePath("/dashboard/contacts");
  redirect(`/dashboard/contacts/${back}?${error ? "error=failed" : "saved=unmerged"}`);
}
