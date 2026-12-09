"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionErrorCode, subscriptionInForce, UUID_RE } from "@/lib/core/admin";
import { parseCostForm } from "@/lib/core/costs";
import { checkCrmForm, checkNoteForm, checkSettingsForm, disabledFromForm, isStaffRole } from "@/lib/core/admin-tools";
import { adminGate, GATE_TEXT, platformAdminRole, serverDbReady } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { requestOrigin } from "@/lib/server/origin";
import { logError as logError_ } from "@/lib/server/log";

// Staff tools. Each one checks again that the caller is a platform admin, checks the input, and
// writes through a database function that also records an audit event. Nothing here touches
// Stripe or sends anything to a customer.

const fields = (formData: FormData) => Object.fromEntries([...formData.keys()].map((k) => [k, formData.get(k)]));
const reasonOk = (formData: FormData) => {
  const note = String(formData.get("note") ?? "").trim();
  return formData.get("confirm") === "yes" && note.length >= 3 && note.length <= 500 ? note : null;
};
const refresh = () => revalidatePath("/admin", "layout");

function orgFrom(formData: FormData): string {
  const org = String(formData.get("org") ?? "");
  if (!UUID_RE.test(org)) redirect("/admin/orgs");
  return org;
}

// Where a CRM form returns to: the organization page, or the CRM board it was sent from.
function crmBack(formData: FormData, org: string) {
  const from = formData.get("from");
  return (q: string): never =>
    redirect(from === "crm" ? `/admin/crm?${q}` : `/admin/orgs/${org}?sec=crm&${q}#crm`);
}

// ---- CRM ---------------------------------------------------------------------------------------

export async function saveCrm(formData: FormData) {
  const gate = await adminGate("crm");
  const org = orgFrom(formData);
  const back = crmBack(formData, org);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  if (!serverDbReady()) back("error=no_db");
  const checked = checkCrmForm(fields(formData));
  if (!checked.ok) return back(`error=${checked.error}`);
  const c = checked.value;
  const { error } = await adminDb().rpc("admin_crm_save", {
    p_org: org, p_stage: c.stage, p_owner_email: c.ownerEmail, p_follow_up: c.followUp, p_tags: c.tags,
    p_contact_name: c.contactName, p_contact_phone: c.contactPhone, p_source: c.source, p_actor: user.id,
  });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back("done=crm");
}

export async function addCrmNote(formData: FormData) {
  const gate = await adminGate("crm");
  const org = orgFrom(formData);
  const back = crmBack(formData, org);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  if (!serverDbReady()) back("error=no_db");
  const checked = checkNoteForm(fields(formData));
  if (!checked.ok) return back(`error=${checked.error}`);
  const { error } = await adminDb().rpc("admin_crm_add_note", {
    p_org: org, p_kind: checked.value.kind, p_body: checked.value.body, p_due: checked.value.due,
    p_author_email: user.email ?? "", p_actor: user.id,
  });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back("done=note");
}

export async function setTaskDone(formData: FormData) {
  const gate = await adminGate("crm");
  const org = orgFrom(formData);
  const back = crmBack(formData, org);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  const id = Number(formData.get("task"));
  if (!Number.isSafeInteger(id) || id < 1) back("error=input");
  const done = formData.get("done") === "yes";
  const { error } = await adminDb().rpc("admin_crm_task_done", { p_note: id, p_done: done, p_actor: user.id });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back(done ? "done=task_done" : "done=task_open");
}

// ---- Feature switches ----------------------------------------------------------------------------

export async function saveFeatures(formData: FormData) {
  const gate = await adminGate("account");
  const org = orgFrom(formData);
  const back = (q: string): never => redirect(`/admin/orgs/${org}?sec=features&${q}#features`);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  const note = reasonOk(formData);
  if (!note) back(formData.get("confirm") === "yes" ? "error=note" : "error=confirm");
  // A paying customer gets a second step: the organization's name is typed out.
  const db = adminDb();
  const [{ data: orgRow }, { data: billing }] = await Promise.all([
    db.from("organizations").select("name").eq("id", org).maybeSingle(),
    db.from("billing_accounts").select("status").eq("organization_id", org).maybeSingle(),
  ]);
  if (!orgRow) back("error=not_found");
  if (subscriptionInForce(billing?.status) && String(formData.get("confirm_name") ?? "").trim() !== String(orgRow?.name ?? "").trim()) {
    back("error=confirm_name_paying");
  }
  const disabled = disabledFromForm(formData.getAll("on").map(String));
  const { error } = await adminDb().rpc("admin_set_features", { p_org: org, p_disabled: disabled, p_actor: user.id, p_note: note });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back("done=features");
}

// ---- Platform settings and admins ----------------------------------------------------------------

export async function saveSettings(formData: FormData) {
  const gate = await adminGate("settings");
  const back = (q: string): never => redirect(`/admin/settings?${q}`);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  const checked = checkSettingsForm(fields(formData));
  if (!checked.ok) return back(`error=${checked.error}`);
  const s = checked.value;
  const { error } = await adminDb().rpc("admin_save_settings", {
    p_trial_days: s.trialDays, p_trial_calls: s.trialCalls, p_signups_open: s.signupsOpen,
    p_announcement: s.announcement, p_tone: s.tone, p_actor: user.id, p_note: s.note,
  });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  revalidatePath("/dashboard", "layout");
  back("done=settings");
}

// ---- Cost rates ------------------------------------------------------------------------------------

// The rates on the cost page: what LiveKit or a plan costs, typed in from the owner's own invoices.
export async function saveCost(formData: FormData) {
  const gate = await adminGate("settings");
  const back = (q: string): never => redirect(`/admin/costs?${q}#rates`);
  if (!gate.ok) return back(`error=${gate.code}`);
  if (!serverDbReady()) back("error=no_db");
  const checked = parseCostForm(fields(formData));
  if (!checked.ok) return back("error=cost");
  const rawId = String(formData.get("id") ?? "");
  const id = UUID_RE.test(rawId) ? rawId : null;
  const c = checked.value;
  const { error } = await adminDb().rpc("admin_cost_save", {
    p_id: id, p_label: c.label, p_provider: c.provider, p_kind: c.kind, p_amount: c.amount, p_actor: gate.user.id,
  });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  revalidatePath("/admin/costs");
  back("done=cost");
}

export async function removeCost(formData: FormData) {
  const gate = await adminGate("settings");
  const back = (q: string): never => redirect(`/admin/costs?${q}#rates`);
  if (!gate.ok) return back(`error=${gate.code}`);
  const id = String(formData.get("id") ?? "");
  if (!UUID_RE.test(id)) back("error=cost");
  const { error } = await adminDb().rpc("admin_cost_remove", { p_id: id, p_actor: gate.user.id });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  revalidatePath("/admin/costs");
  back("done=cost_removed");
}

// Only the owners named in PLATFORM_ADMIN_EMAILS add or remove staff admins.
export async function addAdmin(formData: FormData) {
  const gate = await adminGate("admins");
  const back = (q: string): never => redirect(`/admin/settings?${q}#admins`);
  if (!gate.ok) return back(gate.code === "role" ? "error=owner_only" : `error=${gate.code}`);
  const { user } = gate;
  const note = reasonOk(formData);
  if (!note) back(formData.get("confirm") === "yes" ? "error=note" : "error=confirm");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) back("error=email");
  if (config().adminEmails.includes(email)) back("error=already_owner");
  const { error } = await adminDb().rpc("admin_add_admin", { p_email: email, p_by: user.email ?? "", p_actor: user.id, p_note: note });
  if (error) back(`error=${error.code === "55000" ? "already_admin" : actionErrorCode(error.code)}`);
  refresh();
  back("done=admin_added");
}

export async function removeAdmin(formData: FormData) {
  const gate = await adminGate("admins");
  const back = (q: string): never => redirect(`/admin/settings?${q}#admins`);
  if (!gate.ok) return back(gate.code === "role" ? "error=owner_only" : `error=${gate.code}`);
  const { user } = gate;
  const note = reasonOk(formData);
  if (!note) back(formData.get("confirm") === "yes" ? "error=note" : "error=confirm");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const { error } = await adminDb().rpc("admin_remove_admin", { p_email: email, p_actor: user.id, p_note: note });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back("done=admin_removed");
}

// ---- Users ---------------------------------------------------------------------------------------

async function targetUser(formData: FormData, back: (q: string) => never) {
  const id = String(formData.get("user") ?? "");
  if (!UUID_RE.test(id)) redirect("/admin/users");
  const { data, error } = await adminDb().auth.admin.getUserById(id);
  if (error || !data.user) back("error=not_found");
  return data.user!;
}

// Disabling a login keeps the account and its data; the person just cannot sign in. Platform
// admins cannot be disabled here (remove them as admin first), and nobody disables themselves.
export async function setUserLogin(formData: FormData) {
  const gate = await adminGate("support");
  const id = String(formData.get("user") ?? "");
  const back = (q: string): never => redirect(`/admin/users/${UUID_RE.test(id) ? id : ""}?${q}`);
  if (!gate.ok) return back(`error=${gate.code}`);
  const { user } = gate;
  const note = reasonOk(formData);
  if (!note) back(formData.get("confirm") === "yes" ? "error=note" : "error=confirm");
  const target = await targetUser(formData, back);
  const disable = formData.get("login") === "off";
  if (disable && target.id === user.id) back("error=self");
  if (disable && (await platformAdminRole(target.email))) back("error=is_admin");
  const { error } = await adminDb().auth.admin.updateUserById(target.id, { ban_duration: disable ? "876000h" : "none" });
  if (error) back("error=failed");
  if (disable) await adminDb().auth.admin.signOut(target.id).catch(() => undefined);
  const { error: logError } = await adminDb().rpc("admin_log", {
    p_org: null, p_action: disable ? "admin.user_disabled" : "admin.user_enabled",
    p_detail: { user_id: target.id, email: target.email ?? null }, p_actor: user.id, p_note: note,
  });
  if (logError) await logError_("admin log failed", { code: logError.code });
  refresh();
  back(disable ? "done=disabled" : "done=enabled");
}

export type LinkState = { link?: string; error?: string };

// A one-time sign-in link for a person who cannot get the email. Nothing is sent: the admin copies
// the link and gives it to the person. The link itself is never stored or logged.
export async function makeSignInLink(_prev: LinkState, formData: FormData): Promise<LinkState> {
  const gate = await adminGate("support");
  if (!gate.ok) return { error: GATE_TEXT[gate.code] };
  const { user } = gate;
  const note = reasonOk(formData);
  if (!note) return { error: formData.get("confirm") === "yes" ? "Give a reason of 3 to 500 characters." : "Tick the confirmation box first." };
  const id = String(formData.get("user") ?? "");
  if (!UUID_RE.test(id)) return { error: "Unknown user." };
  const db = adminDb();
  const { data: u } = await db.auth.admin.getUserById(id);
  if (!u.user?.email) return { error: "This user has no email address." };
  const site = await requestOrigin();
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: u.user.email });
  const hashed = data?.properties?.hashed_token;
  if (error || !hashed) return { error: "The link could not be made. Try again." };
  const { error: logError } = await db.rpc("admin_log", {
    p_org: null, p_action: "admin.recovery_link_created", p_detail: { user_id: id, email: u.user.email }, p_actor: user.id, p_note: note,
  });
  if (logError) return { error: "The link was not shown because the audit event could not be written." };
  return { link: `${site}/auth/callback?token_hash=${encodeURIComponent(hashed)}&type=magiclink` };
}

// ---- Staff roles, bulk CRM and notes on users ----------------------------------------------------

export async function setAdminRole(formData: FormData) {
  const gate = await adminGate("admins");
  const back = (q: string): never => redirect(`/admin/settings?${q}#admins`);
  if (!gate.ok) return back(gate.code === "role" ? "error=owner_only" : `error=${gate.code}`);
  const note = reasonOk(formData);
  if (!note) back(formData.get("confirm") === "yes" ? "error=note" : "error=confirm");
  const role = String(formData.get("role") ?? "");
  if (!isStaffRole(role)) back("error=input");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const { error } = await adminDb().rpc("admin_set_admin_role", { p_email: email, p_role: role, p_actor: gate.user.id, p_note: note });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back("done=role_changed");
}

// Stage or sales owner on many organizations at once, from the Organizations list.
export async function bulkCrm(formData: FormData) {
  const gate = await adminGate("crm");
  const keep = String(formData.get("back") ?? "");
  const base = keep.startsWith("/admin/orgs") ? keep : "/admin/orgs";
  const back = (q: string): never => redirect(`${base}${base.includes("?") ? "&" : "?"}${q}`);
  if (!gate.ok) return back(`error=${gate.code}`);
  if (!serverDbReady()) back("error=no_db");
  const orgs = formData.getAll("org").map(String).filter((o) => UUID_RE.test(o));
  if (!orgs.length) back("error=none_picked");
  if (orgs.length > 200) back("error=too_many");
  const stage = String(formData.get("stage") ?? "");
  const owner = String(formData.get("owner") ?? "").trim();
  const clear = formData.get("clear_owner") === "yes";
  const { error } = await adminDb().rpc("admin_crm_bulk", {
    p_orgs: orgs, p_stage: stage || null, p_owner_email: clear ? null : owner || null, p_clear_owner: clear, p_actor: gate.user.id,
  });
  if (error) back(`error=${error.code === "22023" ? "bulk_input" : actionErrorCode(error.code)}`);
  refresh();
  back("done=bulk");
}

export async function addUserNote(formData: FormData) {
  const gate = await adminGate("crm");
  const id = String(formData.get("user") ?? "");
  if (!UUID_RE.test(id)) redirect("/admin/users");
  const back = (q: string): never => redirect(`/admin/users/${id}?${q}#notes`);
  if (!gate.ok) return back(`error=${gate.code}`);
  const body = String(formData.get("body") ?? "").trim();
  if (!body || body.length > 2000) back("error=body");
  const { error } = await adminDb().rpc("admin_user_note_add", { p_user: id, p_body: body, p_author_email: gate.user.email ?? "", p_actor: gate.user.id });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back("done=user_note");
}
