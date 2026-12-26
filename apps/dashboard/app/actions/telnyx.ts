"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { UUID_RE } from "@/lib/core/admin";
import { formatUs, isUsLocalE164 } from "@/lib/core/phone";
import { provisionNumber, type ProvisionResult } from "@/lib/core/provisioning";
import { requirePlatformAdmin } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { provisionDeps } from "@/lib/server/provisioning";
import { runTelnyxSetup } from "@/lib/server/telnyx";

const back = (q: string): never => redirect(`/admin/status?${q}#telnyx`);
const audit = (actor: string, organizationId: string | null, action: string, detail: Record<string, unknown>) =>
  adminDb().from("audit_events").insert({ organization_id: organizationId, actor_user_id: actor, action, detail }).then(() => undefined, () => undefined);

// Connects Telnyx to LiveKit (see lib/server/telnyx.ts). Platform admins only. It changes the
// Telnyx account and the LiveKit project, so it runs only when the owner presses the button.
export async function connectTelnyx() {
  const user = await requirePlatformAdmin();
  const result = await runTelnyxSetup();
  await audit(user.id, null, result.ok ? "telnyx.setup_ok" : "telnyx.setup_failed", { detail: result.detail });
  back(`telnyx=${result.ok ? "ok" : "failed"}&telnyx_detail=${encodeURIComponent(result.detail.slice(0, 300))}`);
}

// Gives a business a new main number (from Telnyx, or Twilio when picked there) in place of its
// old one. This buys a number.
// The old number stops answering for the business but stays on the carrier account until it is
// released there. If the new number cannot be set up, the old one is put back.
export async function replaceMainNumber(formData: FormData) {
  const user = await requirePlatformAdmin();
  const orgId = String(formData.get("org") ?? "");
  const e164 = String(formData.get("e164") ?? "");
  const carrier = String(formData.get("via") ?? "") === "twilio" ? "twilio" : "telnyx";
  if (!UUID_RE.test(orgId) || !isUsLocalE164(e164)) back("tx=failed&tx_detail=Pick+a+business+and+a+number.");
  if (formData.get("confirm") !== "yes") back(`tx_pick=${encodeURIComponent(e164)}&tx_via=${carrier}&tx=failed&tx_detail=${encodeURIComponent("Tick the box to confirm first.")}`);
  const deps = provisionDeps();
  if (!deps) back("tx=failed&tx_detail=Number+setup+is+not+configured.");

  const db = adminDb();
  const { data: org } = await db.from("organizations").select("name").eq("id", orgId).maybeSingle();
  if (!org) back("tx=failed&tx_detail=Business+not+found.");
  const { data: mainOrder } = await db
    .from("number_orders").select("id, e164").eq("organization_id", orgId).eq("status", "active").eq("kind", "main").maybeSingle();
  const { data: rows } = await db.from("phone_numbers").select("*").eq("organization_id", orgId).order("created_at");
  const oldE164 = (mainOrder?.e164 as string | undefined) ?? (rows?.[0]?.e164 as string | undefined) ?? null;
  const oldRow = (rows ?? []).find((r) => r.e164 === oldE164) ?? null;
  if (oldE164 === e164) back("tx=failed&tx_detail=That+is+already+this+business%27s+number.");

  // Take the old main number out, keeping it to put back if the new one fails.
  if (mainOrder) await db.from("number_orders").update({ status: "released", updated_at: new Date().toISOString() }).eq("id", mainOrder.id);
  if (oldRow) await db.from("phone_numbers").delete().eq("organization_id", orgId).eq("e164", oldE164);

  let result: ProvisionResult;
  try {
    result = await provisionNumber(deps!, { organizationId: orgId, userId: user.id, e164, kind: "main", carrier });
  } catch (e) {
    result = { ok: false, reason: "carrier_failed", message: (e instanceof Error ? e.message : "unknown error").slice(0, 200) };
  }
  if (!result.ok) {
    if (oldRow) await db.from("phone_numbers").insert(oldRow);
    if (mainOrder) await db.from("number_orders").update({ status: "active", updated_at: new Date().toISOString() }).eq("id", mainOrder.id);
    await audit(user.id, orgId, "number.replace_failed", { e164, old: oldE164, reason: result.reason });
    back(`tx_pick=${encodeURIComponent(e164)}&tx_via=${carrier}&tx=failed&tx_detail=${encodeURIComponent(`Nothing changed for ${org!.name}: ${result.message}`)}`);
  }
  await audit(user.id, orgId, "number.replaced", { e164, old: oldE164, carrier });
  revalidatePath("/dashboard", "layout");
  back(
    `tx=ok&tx_detail=${encodeURIComponent(
      `${formatUs(e164)} now answers for ${org!.name}.${oldE164 ? ` ${formatUs(oldE164)} no longer answers for them; it is still on the carrier account until it is released there.` : ""}`,
    )}`,
  );
}
