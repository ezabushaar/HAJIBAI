"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminDb } from "@/lib/server/admin-db";
import { cancelBooking } from "@/lib/server/calendar";
import { canManage, requireOrg } from "@/lib/supabase/server";

const PAGE = "/dashboard/settings/booking";

async function manager() {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${PAGE}?error=role`);
  return ctx;
}

const int = (v: FormDataEntryValue | null, lo: number, hi: number, dflt: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};

export async function saveBookingRules(formData: FormData) {
  const { supabase, org } = await manager();
  const label = String(formData.get("hours_label") ?? "").trim().slice(0, 40);
  const { error } = await supabase
    .from("receptionist_configs")
    .update({
      booking_enabled: formData.get("enabled") === "on",
      booking_hours_label: label || null,
      booking_buffer_minutes: int(formData.get("buffer"), 0, 120, 0),
      booking_notice_hours: int(formData.get("notice"), 0, 168, 2),
      booking_days_ahead: int(formData.get("days"), 1, 180, 30),
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", org.id);
  if (error) redirect(`${PAGE}?error=failed`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=booking#rules`);
}

export async function addService(formData: FormData) {
  const { supabase, org } = await manager();
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const minutes = int(formData.get("minutes"), 5, 480, 30);
  const price_note = String(formData.get("price") ?? "").trim().slice(0, 80);
  if (!name) redirect(`${PAGE}?error=service#services`);
  const { error } = await supabase.from("booking_services").insert({ organization_id: org.id, name, minutes, price_note });
  if (error) redirect(`${PAGE}?error=failed`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=service#services`);
}

export async function removeService(formData: FormData) {
  const { supabase } = await manager();
  await supabase.from("booking_services").delete().eq("id", String(formData.get("id") ?? ""));
  revalidatePath(PAGE);
  redirect(`${PAGE}#services`);
}

// Disconnecting stops booking at once. The calendar keeps its events.
export async function disconnectCalendar() {
  const { org } = await manager();
  await adminDb().from("calendar_connections").delete().eq("organization_id", org.id);
  revalidatePath(PAGE);
  redirect(`${PAGE}#calendar`);
}

export async function cancelBookingAction(formData: FormData) {
  const { org } = await manager();
  try {
    await cancelBooking(org.id, String(formData.get("id") ?? ""));
  } catch {
    redirect(`${PAGE}?error=calendar#upcoming`);
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}#upcoming`);
}
