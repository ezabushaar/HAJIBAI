"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { LOCATION_COOKIE, requireOrg } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function choose(orgId: string) {
  (await cookies()).set(LOCATION_COOKIE, orgId, { path: "/", sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
}

// Switch which location the dashboard shows. The person must belong to it; otherwise nothing shows,
// so the choice is checked here too and ignored when it is not theirs.
export async function switchLocation(formData: FormData) {
  const { supabase, user } = await requireOrg();
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) redirect("/dashboard/org");
  const { data } = await supabase.rpc("my_locations");
  const mine = ((data ?? []) as Array<{ id: string }>).some((l) => l.id === id);
  if (!mine || !user) redirect("/dashboard/org");
  await choose(id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard");
}

export async function addLocation(formData: FormData) {
  const { supabase, org } = await requireOrg();
  if (org.role !== "owner") redirect("/dashboard/org?error=role#locations");
  const name = String(formData.get("name") ?? "").trim();
  const tz = String(formData.get("timezone") ?? "").trim();
  const { data: id, error } = await supabase.rpc("add_location", { p_source: org.id, p_name: name, p_timezone: tz });
  if (error || typeof id !== "string") redirect("/dashboard/org?error=location#locations");
  await choose(id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/number");
}
