"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createPortingDraft } from "@/lib/core/telnyx";
import { toE164 } from "@/lib/core/phone";
import { adminDb } from "@/lib/server/admin-db";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { sealToken } from "@/lib/server/calendar";
import { config } from "@/lib/server/env";
import { canManage, requireOrg } from "@/lib/supabase/server";

const PAGE = "/dashboard/number/port";

// A business asks to bring its existing number to HAJIB. Owners and admins only.
export async function requestPort(formData: FormData) {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${PAGE}?error=role`);
  const numbers = String(formData.get("numbers") ?? "")
    .split(/[\n,]+/)
    .map((n) => toE164(n.trim()))
    .filter((n): n is string => !!n);
  const unique = [...new Set(numbers)].slice(0, 10);
  const account_name = String(formData.get("account_name") ?? "").trim().slice(0, 120);
  const service_address = String(formData.get("service_address") ?? "").trim().slice(0, 300);
  const authorized_by = String(formData.get("authorized_by") ?? "").trim().slice(0, 120);
  if (!unique.length || !account_name || !service_address || !authorized_by || formData.get("agree") !== "on") redirect(`${PAGE}?error=port`);
  const pin = String(formData.get("pin") ?? "").trim().slice(0, 40);
  const { error } = await adminDb().from("port_requests").insert({
    organization_id: ctx.org.id,
    numbers: unique,
    current_carrier: String(formData.get("carrier") ?? "").trim().slice(0, 80),
    account_name,
    account_number: String(formData.get("account_number") ?? "").trim().slice(0, 60),
    pin_enc: pin ? sealToken(pin) : null,
    service_address,
    authorized_by,
    requested_by: ctx.user.id,
  });
  if (error) redirect(`${PAGE}?error=failed`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?saved=port`);
}

// HAJIB staff: start the carrier's porting order (a free draft). The letter of authorization and
// final confirmation are finished in the Telnyx portal.
export async function createPortDraft(formData: FormData) {
  await requirePlatformAdmin();
  const id = String(formData.get("id") ?? "");
  const c = config();
  if (!c.telnyx) redirect("/admin/ports?error=telnyx");
  const db = adminDb();
  const { data: r } = await db.from("port_requests").select("id, numbers, organization_id, status").eq("id", id).maybeSingle();
  if (!r || r.status !== "requested") redirect("/admin/ports");
  try {
    const order = await createPortingDraft(c.telnyx, fetch, r.numbers as string[], `hajib-${String(r.id).slice(0, 8)}`);
    await db.from("port_requests").update({ status: "draft_created", carrier_order_id: order.id, detail: null, updated_at: new Date().toISOString() }).eq("id", id);
  } catch (e) {
    await db.from("port_requests").update({ detail: e instanceof Error ? e.message.slice(0, 200) : "failed", updated_at: new Date().toISOString() }).eq("id", id);
  }
  revalidatePath("/admin/ports");
  redirect("/admin/ports");
}

export async function setPortStatus(formData: FormData) {
  await requirePlatformAdmin();
  const status = String(formData.get("status") ?? "");
  if (!["submitted", "ported", "rejected", "cancelled"].includes(status)) redirect("/admin/ports");
  await adminDb().from("port_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", String(formData.get("id") ?? ""));
  revalidatePath("/admin/ports");
  redirect("/admin/ports");
}
