"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseRecipient } from "@/lib/core/notify";
import { canManage, requireOrg } from "@/lib/supabase/server";

// Who hears about a new caller message, and how. Row level security also limits these writes to
// owners and admins of the signed-in organization; the role check here gives a clear message.
const PAGE = "/dashboard/settings/notifications";

async function manager() {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${PAGE}?error=role`);
  return ctx;
}

export async function addRecipient(formData: FormData) {
  const { supabase, user, org } = await manager();
  const parsed = parseRecipient(String(formData.get("channel") ?? ""), String(formData.get("address") ?? ""));
  if ("error" in parsed) redirect(`${PAGE}?error=${parsed.error === "channel" ? "failed" : parsed.error}`);
  const { error } = await supabase.from("notification_recipients").insert({
    organization_id: org.id,
    channel: parsed.channel,
    address: parsed.address,
    urgent_only: formData.get("urgent_only") === "on",
    created_by: user.id,
  });
  if (error) redirect(`${PAGE}?error=${error.code === "23505" ? "recipient_exists" : error.code === "23514" ? "recipients_full" : "failed"}`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=recipient`);
}

export async function updateRecipient(formData: FormData) {
  const { supabase, org } = await manager();
  const { error } = await supabase
    .from("notification_recipients")
    .update({ enabled: formData.get("enabled") === "on", urgent_only: formData.get("urgent_only") === "on" })
    .eq("organization_id", org.id)
    .eq("id", String(formData.get("id") ?? ""));
  if (error) redirect(`${PAGE}?error=failed`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=recipient`);
}

export async function removeRecipient(formData: FormData) {
  const { supabase, org } = await manager();
  await supabase
    .from("notification_recipients")
    .delete()
    .eq("organization_id", org.id)
    .eq("id", String(formData.get("id") ?? ""));
  revalidatePath(PAGE);
  redirect(PAGE);
}
