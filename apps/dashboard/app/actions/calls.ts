"use server";

import { revalidatePath } from "next/cache";
import { requireOrg } from "@/lib/supabase/server";

// "Mark as checked" on a call the receptionist flagged. The database function checks membership.
export async function markChecked(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { supabase } = await requireOrg();
  await supabase.rpc("mark_call_checked", { p_call: id });
  revalidatePath("/dashboard", "layout");
}
