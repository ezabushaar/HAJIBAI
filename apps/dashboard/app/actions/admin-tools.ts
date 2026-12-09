"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionErrorCode, UUID_RE } from "@/lib/core/admin";
import { checkCrmForm, checkNoteForm, checkSettingsForm, disabledFromForm } from "@/lib/core/admin-tools";
import { platformAdminRole, requireAdmin, serverDbReady } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { requestOrigin } from "@/lib/server/origin";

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
  const { user } = await requireAdmin();
  const org = orgFrom(formData);
  const back = crmBack(formData, org);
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
  const { user } = await requireAdmin();
  const org = orgFrom(formData);
  const back = crmBack(formData, org);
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
  const { user } = await requireAdmin();
  const org = orgFrom(formData);
  const back = crmBack(formData, org);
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
  const { user } = await requireAdmin();
  const org = orgFrom(formData);
  const back = (q: string): never => redirect(`/admin/orgs/${org}?sec=features&${q}#features`);
  const note = reasonOk(formData);
  if (!note) back(formData.get("confirm") === "yes" ? "error=note" : "error=confirm");
  const disabled = disabledFromForm(formData.getAll("on").map(String));
  const { error } = await adminDb().rpc("admin_set_features", { p_org: org, p_disabled: disabled, p_actor: user.id, p_note: note });
  if (error) back(`error=${actionErrorCode(error.code)}`);
  refresh();
  back("done=features");
}

// ---- Platform settings and admins ----------------------------------------------------------------

export async function saveSettings(formData: FormData) {
  const { user } = await requireAdmin();
  const back = (q: string): never => redirect(`/admin/settings?${q}`);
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

// Only the owners named in PLATFORM_ADMIN_EMAILS add or remove staff admins.
export async function addAdmin(formData: FormData) {
  const { user, role } = await requireAdmin();
  const back = (q: string): never => redirect(`/admin/settings?${q}#admins`);
  if (role !== "owner") back("error=owner_only");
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
  const { user, role } = await requireAdmin();
  const back = (q: string): never => redirect(`/admin/settings?${q}#admins`);
  if (role !== "owner") back("error=owner_only");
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
  const { user } = await requireAdmin();
  const id = String(formData.get("user") ?? "");
  const back = (q: string): never => redirect(`/admin/users/${UUID_RE.test(id) ? id : ""}?${q}`);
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
  if (logError) console.error("admin log failed", logError.code);
  refresh();
  back(disable ? "done=disabled" : "done=enabled");
}

export type LinkState = { link?: string; error?: string };

// A one-time sign-in link for a person who cannot get the email. Nothing is sent: the admin copies
// the link and gives it to the person. The link itself is never stored or logged.
export async function makeSignInLink(_prev: LinkState, formData: FormData): Promise<LinkState> {
  const { user } = await requireAdmin();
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
