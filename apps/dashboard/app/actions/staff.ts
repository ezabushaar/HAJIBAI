"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseContact } from "@/lib/core/transfer";
import { canManage, requireOrg } from "@/lib/supabase/server";

// The people a caller may be connected to. Row level security limits every change to owners and
// admins of the signed-in organization; the checks here only give a clear message first.
const STAFF = "/dashboard/settings/staff";

async function manager() {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${STAFF}?error=role`);
  return ctx;
}

const done = (saved?: string) => {
  revalidatePath(STAFF);
  redirect(saved ? `${STAFF}?saved=${saved}#people` : `${STAFF}#people`);
};

export async function addContact(formData: FormData) {
  const { supabase, org } = await manager();
  const parsed = parseContact({
    name: String(formData.get("name") ?? ""),
    role: String(formData.get("role") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  });
  if (!parsed.ok) redirect(`${STAFF}?error=${parsed.error}#people`);
  // A new person starts not allowed to receive transfers. The owner turns that on separately.
  const { error } = await supabase.from("contacts").insert({ organization_id: org.id, ...parsed.contact, approved: false });
  if (error) redirect(`${STAFF}?error=failed#people`);
  done();
}

// Who may receive transferred calls, and during which opening-hours schedule. One step in the
// database: the approval and the routing rule the voice agent reads change together.
export async function setContactTransfer(formData: FormData) {
  const { supabase, org } = await manager();
  const allowed = formData.get("allowed") === "on";
  const label = String(formData.get("hours_label") ?? "").trim().slice(0, 40);
  const { error } = await supabase.rpc("set_contact_transfer", {
    p_contact: String(formData.get("id") ?? ""),
    p_allowed: allowed,
    p_hours_label: label,
  });
  if (error) redirect(`${STAFF}?error=failed#people`);
  // What calls this person takes, and whether they are the default when nothing matches.
  const id = String(formData.get("id") ?? "");
  const handles = String(formData.get("handles") ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  const isDefault = formData.get("is_default") === "on";
  if (isDefault) {
    // Only one default person per business: clear the old one first.
    await supabase.from("contacts").update({ is_default: false }).eq("organization_id", org.id).eq("is_default", true).neq("id", id);
  }
  const { error: reasonError } = await supabase
    .from("contacts")
    .update({ handles, is_default: isDefault })
    .eq("organization_id", org.id)
    .eq("id", id);
  if (reasonError) redirect(`${STAFF}?error=failed#people`);
  done();
}

// Whether the receptionist asks what a call is about before connecting a person.
export async function setAskReason(formData: FormData) {
  const { supabase, org } = await manager();
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ ask_reason_first: formData.get("ask") === "1" })
    .eq("organization_id", org.id);
  if (error) redirect(`${STAFF}?error=failed#people`);
  done();
}

// A quick on and off, for a day off, without losing the person's settings.
export async function setContactActive(formData: FormData) {
  const { supabase, org } = await manager();
  const { error } = await supabase
    .from("contacts")
    .update({ active: formData.get("active") === "1" })
    .eq("organization_id", org.id)
    .eq("id", String(formData.get("id") ?? ""));
  if (error) redirect(`${STAFF}?error=failed#people`);
  done();
}

export async function removeContact(formData: FormData) {
  const { supabase, org } = await manager();
  // The database also takes the person out of every routing rule.
  await supabase.from("contacts").delete().eq("organization_id", org.id).eq("id", String(formData.get("id") ?? ""));
  done();
}
