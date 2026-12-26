"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { toE164 } from "@/lib/core/phone";
import { autoE911, syncNumberE911 } from "@/lib/server/phone";
import { requireOrg } from "@/lib/supabase/server";

// Team phone settings. Every change runs as the signed-in person; the database functions check
// whether they are an owner or admin (or, for "my line", that it is their own line).
const PAGE = "/dashboard/settings/phone";
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const background = (orgId: string) => after(() => autoE911(orgId).then(() => undefined).catch(() => undefined));
const done = (ok: boolean) => {
  revalidatePath(PAGE);
  revalidatePath("/dashboard/dialer");
  redirect(`${PAGE}?${ok ? "saved=1" : "error=1"}`);
};

export async function saveLine(f: FormData) {
  const { supabase, org } = await requireOrg();
  const { error } = await supabase.rpc("admin_save_line", {
    p_org: org.id, p_user: s(f, "user"), p_extension: s(f, "extension"), p_name: s(f, "name"),
    p_direct: s(f, "direct") || null, p_enabled: f.get("enabled") === "on", p_take_calls: f.get("take_calls") === "on",
  });
  // A newly assigned direct number gets its 911 address right away.
  if (!error) background(org.id);
  done(!error);
}

export async function removeLine(f: FormData) {
  const { supabase, org } = await requireOrg();
  const { error } = await supabase.rpc("admin_remove_line", { p_org: org.id, p_line: s(f, "line") });
  done(!error);
}

export async function saveMyLine(f: FormData) {
  const { supabase, org } = await requireOrg();
  const cellRaw = s(f, "cell");
  const cell = cellRaw ? toE164(cellRaw) : null;
  if (cellRaw && !cell) return done(false);
  const { error } = await supabase.rpc("save_my_line", {
    p_org: org.id, p_cell: cell, p_ring_browser: f.get("ring_browser") === "on", p_ring_cell: f.get("ring_cell") === "on",
    p_caller_id: s(f, "caller_id"),
  });
  done(!error);
}

export async function addBusinessLocation(f: FormData) {
  const { supabase, org } = await requireOrg();
  const { error } = await supabase.rpc("add_emergency_location", {
    p_org: org.id, p_label: s(f, "label"), p_street: s(f, "street"), p_detail: s(f, "detail"), p_city: s(f, "city"),
    p_state: s(f, "state").toUpperCase(), p_postal: s(f, "postal"), p_personal: false,
  });
  // The business's numbers pick up this address and are registered for 911.
  if (!error) background(org.id);
  done(!error);
}

export async function setNumberLocation(f: FormData) {
  const { supabase, org } = await requireOrg();
  const e164 = s(f, "number");
  const { error } = await supabase.rpc("set_number_location", { p_org: org.id, p_e164: e164, p_location: s(f, "location") });
  if (!error) {
    const orgId = org.id;
    after(() => syncNumberE911(orgId, e164).then(() => undefined).catch(() => undefined));
  }
  done(!error);
}

export async function savePhoneSettings(f: FormData) {
  const { supabase, org } = await requireOrg();
  const emails = s(f, "emails").split(/[\s,;]+/).filter(Boolean).slice(0, 5);
  const ring = Math.min(60, Math.max(10, Number(s(f, "ring")) || 25));
  const { error } = await supabase.rpc("save_phone_settings", { p_org: org.id, p_emails: emails, p_ring_seconds: ring });
  done(!error);
}

// "Change the business address" in one step (Settings home): saves the new address and points
// every business number at it, then registers 911 for them in the background. Old addresses stay
// on file, as the 911 history needs them.
export async function changeBusinessAddress(f: FormData) {
  const { supabase, org } = await requireOrg();
  const back = (q: string): never => redirect(`/dashboard/org?${q}#address`);
  const state = s(f, "state").toUpperCase();
  const postal = s(f, "postal");
  if (s(f, "street").length < 3 || s(f, "city").length < 2 || !/^[A-Z]{2}$/.test(state) || !/^[0-9]{5}(-[0-9]{4})?$/.test(postal)) back("error=biz_address");
  const { data: id, error } = await supabase.rpc("add_emergency_location", {
    p_org: org.id, p_label: "Business address", p_street: s(f, "street"), p_detail: s(f, "detail"), p_city: s(f, "city"),
    p_state: state, p_postal: postal, p_personal: false,
  });
  if (error || !id) back("error=failed");
  const { data: nums } = await supabase.from("phone_numbers").select("e164").eq("organization_id", org.id);
  for (const n of nums ?? []) {
    await supabase.rpc("set_number_location", { p_org: org.id, p_e164: String(n.e164), p_location: String(id) });
  }
  const orgId = org.id;
  after(async () => {
    for (const n of nums ?? []) await syncNumberE911(orgId, String(n.e164)).catch(() => undefined);
  });
  revalidatePath("/dashboard/org");
  revalidatePath(PAGE);
  back("saved=address");
}
