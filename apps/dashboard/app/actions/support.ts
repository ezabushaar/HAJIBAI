"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/admin";
import { endSupport, startSupport } from "@/lib/server/support";
import { supabaseServer } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// HAJIB platform admins only: open one business's dashboard to help, with a reason.
export async function openSupportSession(formData: FormData) {
  const { user } = await requireAdmin();
  const org = String(formData.get("org") ?? "");
  const reason = String(formData.get("reason") ?? "").trim().replace(/\s+/g, " ");
  if (!UUID.test(org)) redirect("/admin/orgs");
  if (reason.length < 3) redirect(`/admin/orgs/${org}?error=support_reason#support`);
  const id = await startSupport(org, { id: user.id, email: user.email ?? "" }, reason);
  if (!id) redirect(`/admin/orgs/${org}?error=support_failed#support`);
  redirect("/dashboard");
}

// Anyone in a session can end it early. It also ends by itself after 60 minutes.
export async function closeSupportSession() {
  const { data } = await (await supabaseServer()).auth.getUser();
  if (data.user) await endSupport(data.user.id);
  redirect("/admin");
}
