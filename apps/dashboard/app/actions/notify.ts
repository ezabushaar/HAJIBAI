"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCallEmail } from "@/lib/core/notify-prefs";
import { requireOrg } from "@/lib/supabase/server";

const PAGE = "/dashboard/account/notifications";

// Saves the signed-in person's own email choices. The database only lets a person write their own row.
export async function saveNotifications(formData: FormData) {
  const { supabase, org, user } = await requireOrg();
  const callEmail = formData.get("call_email");
  if (!isCallEmail(callEmail)) redirect(`${PAGE}?error=choice`);
  const { error } = await supabase.from("notification_prefs").upsert(
    { organization_id: org.id, user_id: user.id, call_email: callEmail, daily_digest: formData.get("daily_digest") === "1" },
    { onConflict: "organization_id,user_id" },
  );
  if (error) redirect(`${PAGE}?error=failed`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?done=1`);
}
