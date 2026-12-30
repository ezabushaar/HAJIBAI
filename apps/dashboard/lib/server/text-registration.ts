import "server-only";

import { cleanLinks } from "@/lib/core/caller-text";
import {
  brandBody,
  brandOutcome,
  campaignBody,
  campaignOutcome,
  type RegistrationForm,
  type RegistrationStatus,
} from "@/lib/core/text-registration";
import { adminDb } from "./admin-db";
import { config } from "./env";

export type Registration = RegistrationForm & {
  organization_id: string;
  carrier: "telnyx" | "twilio";
  status: RegistrationStatus;
  brand_id: string | null;
  campaign_id: string | null;
  reason: string | null;
  requested_at: string | null;
  approved_by_email: string | null;
  filed_at: string | null;
  decided_at: string | null;
  updated_at: string;
};

const BASE = "https://api.telnyx.com/v2";
type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {});

// One Telnyx request. The key is never logged or returned. Errors carry Telnyx's own reason.
async function telnyx(method: "GET" | "POST", path: string, body?: unknown): Promise<Json> {
  const key = config().telnyx?.apiKey;
  if (!key) throw new Error("Telnyx is not connected");
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const text = await res.text();
  let json: Json = {};
  try {
    json = text ? obj(JSON.parse(text)) : {};
  } catch {
    json = {};
  }
  if (!res.ok) {
    const first = obj(Array.isArray(json.errors) ? json.errors[0] : null);
    throw new Error(String(first.detail || first.title || `Telnyx said no (${res.status})`).slice(0, 300));
  }
  // The 10DLC endpoints answer either { data: {...} } or the object itself.
  return Object.keys(obj(json.data)).length ? obj(json.data) : json;
}

export async function loadRegistration(orgId: string): Promise<Registration | null> {
  const { data } = await adminDb().from("text_registrations").select("*").eq("organization_id", orgId).maybeSingle();
  return (data as Registration | null) ?? null;
}

async function update(orgId: string, changes: Partial<Registration>) {
  await adminDb().from("text_registrations").update({ ...changes, updated_at: new Date().toISOString() }).eq("organization_id", orgId);
}

// The business's own main number on Telnyx (never a staff member's direct line).
async function mainTelnyxNumber(orgId: string): Promise<string | null> {
  const { data } = await adminDb().from("phone_numbers").select("e164, carrier, label, created_at").eq("organization_id", orgId).order("created_at");
  const n = (data ?? []).find((r) => r.carrier === "telnyx" && r.label !== "Direct line");
  return n ? String(n.e164) : null;
}

// Step 1, after a HAJIB admin approves: file the brand under the business's own name.
export async function fileBrand(orgId: string, approverEmail: string): Promise<{ ok: boolean; reason?: string }> {
  const reg = await loadRegistration(orgId);
  if (!reg || reg.status !== "requested") return { ok: false, reason: "not_requested" };
  if (reg.carrier !== "telnyx") return { ok: false, reason: "carrier_not_supported" };
  if (!(await mainTelnyxNumber(orgId))) return { ok: false, reason: "no_telnyx_number" };
  await update(orgId, { status: "filing", approved_by_email: approverEmail.slice(0, 254), reason: null });
  try {
    const brand = await telnyx("POST", "/10dlc/brand", brandBody(reg));
    const brandId = String(brand.brandId ?? brand.id ?? "");
    if (!brandId) throw new Error("Telnyx did not return a brand id");
    await update(orgId, { status: "carrier_review", brand_id: brandId, filed_at: new Date().toISOString() });
    return { ok: true };
  } catch (e) {
    await update(orgId, { status: "failed", reason: e instanceof Error ? e.message : "Filing failed" });
    return { ok: false, reason: "telnyx_error" };
  }
}

// Steps 2 and 3, run whenever the status is checked: once the brand is verified, file the campaign
// and attach the number; then follow the campaign until carriers approve or reject it.
export async function refreshRegistration(orgId: string): Promise<RegistrationStatus | null> {
  const reg = await loadRegistration(orgId);
  if (!reg || reg.status !== "carrier_review" || !reg.brand_id) return reg?.status ?? null;
  try {
    if (!reg.campaign_id) {
      const brand = await telnyx("GET", `/10dlc/brand/${encodeURIComponent(reg.brand_id)}`);
      const outcome = brandOutcome(String(brand.identityStatus ?? ""));
      if (outcome === "unverified") {
        await update(orgId, { status: "rejected", reason: "The carrier registry could not verify the business details. Check the legal name and EIN match IRS records exactly.", decided_at: new Date().toISOString() });
        return "rejected";
      }
      if (outcome === "waiting") return "carrier_review";
      const { data: cfg } = await adminDb().from("receptionist_configs").select("display_name, caller_text_links, caller_text_address").eq("organization_id", orgId).maybeSingle();
      const campaign = await telnyx(
        "POST",
        "/10dlc/campaignBuilder",
        campaignBody({ brandId: reg.brand_id, business: reg.display_name || String(cfg?.display_name ?? ""), address: String(cfg?.caller_text_address || "") || `${reg.street}, ${reg.city}, ${reg.state} ${reg.postal}`, links: cleanLinks(cfg?.caller_text_links) }),
      );
      const campaignId = String(campaign.campaignId ?? campaign.id ?? "");
      if (!campaignId) throw new Error("Telnyx did not return a campaign id");
      await update(orgId, { campaign_id: campaignId });
      const number = await mainTelnyxNumber(orgId);
      if (number) await telnyx("POST", "/10dlc/phoneNumberCampaign", { phoneNumber: number, campaignId });
      return "carrier_review";
    }
    const campaign = await telnyx("GET", `/10dlc/campaign/${encodeURIComponent(reg.campaign_id)}`);
    const outcome = campaignOutcome(String(campaign.campaignStatus ?? ""));
    if (outcome === "approved") {
      await update(orgId, { status: "approved", reason: null, decided_at: new Date().toISOString() });
      return "approved";
    }
    if (outcome === "rejected") {
      const why = String(campaign.failureReasons ?? "").trim() || `Carrier status: ${String(campaign.campaignStatus)}`;
      await update(orgId, { status: "rejected", reason: why.slice(0, 500), decided_at: new Date().toISOString() });
      return "rejected";
    }
    return "carrier_review";
  } catch (e) {
    // A failed check changes nothing; the next check tries again. The reason is kept for the admin.
    await update(orgId, { reason: e instanceof Error ? e.message.slice(0, 500) : "Status check failed" });
    return "carrier_review";
  }
}

// A HAJIB admin turns a request down before anything is filed (nothing is charged).
export async function declineRequest(orgId: string, reason: string, approverEmail: string) {
  await update(orgId, { status: "rejected", reason: reason.slice(0, 500) || "Declined by HAJIB", approved_by_email: approverEmail.slice(0, 254), decided_at: new Date().toISOString() });
}

export async function listRegistrations(): Promise<Array<Registration & { org_name: string }>> {
  const { data } = await adminDb()
    .from("text_registrations")
    .select("*, organizations(name)")
    .order("updated_at", { ascending: false })
    .limit(200);
  return ((data ?? []) as Array<Registration & { organizations: { name: string } | null }>).map((r) => ({ ...r, org_name: r.organizations?.name ?? "" }));
}
