"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { canManageTeam, hashInviteToken, inviteLink, invitePath, newInviteToken, normalizeEmail } from "@/lib/core/invites";
import { requestOrigin } from "@/lib/server/origin";
import { joinWithInvite, sendInviteEmail, type SendResult } from "@/lib/server/team";
import { requireOrg, supabaseServer } from "@/lib/supabase/server";

const TEAM = "/dashboard/settings/team";

// What the invite and resend forms show afterwards. The link is returned only to the owner who
// asked, and only when the email was not sent, so they can pass it on by hand.
export type InviteState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "link"; email: string; link: string; why: Exclude<SendResult, { sent: true }>["reason"] }
  | { status: "error"; code: string };

async function owner() {
  const ctx = await requireOrg();
  return canManageTeam(ctx.org.role) ? ctx : null;
}

const dbError = (code: string | undefined) =>
  code === "42501" ? "owner" : code === "22023" ? "email" : code === "54000" ? "full" : code === "HJ429" ? "rate" : code === "55000" ? "closed" : "failed";

async function deliver(email: string, token: string): Promise<InviteState> {
  const origin = await requestOrigin();
  const result = await sendInviteEmail(email, origin, token);
  revalidatePath(TEAM);
  return result.sent ? { status: "sent", email } : { status: "link", email, link: inviteLink(origin, token), why: result.reason };
}

export async function inviteStaff(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const ctx = await owner();
  if (!ctx) return { status: "error", code: "owner" };
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!email) return { status: "error", code: "email" };
  if (email === ctx.user.email?.toLowerCase()) return { status: "error", code: "self" };
  const { token, hash } = newInviteToken();
  // Staff uses the original function; Admin needs the role-aware one (migration 0029).
  const role = formData.get("role") === "admin" ? "admin" : "staff";
  const { error } =
    role === "admin"
      ? await ctx.supabase.rpc("create_invitation_as", { p_org: ctx.org.id, p_email: email, p_token_hash: hash, p_role: role })
      : await ctx.supabase.rpc("create_invitation", { p_org: ctx.org.id, p_email: email, p_token_hash: hash });
  if (error) return { status: "error", code: dbError(error.code) };
  return deliver(email, token);
}

// A fresh link and seven more days. The old link stops working.
export async function resendInvite(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const ctx = await owner();
  if (!ctx) return { status: "error", code: "owner" };
  const id = String(formData.get("id") ?? "");
  const { data: row } = await ctx.supabase.from("org_invitations").select("email").eq("id", id).maybeSingle();
  if (!row) return { status: "error", code: "closed" };
  const { token, hash } = newInviteToken();
  const { error } = await ctx.supabase.rpc("renew_invitation", { p_invite: id, p_token_hash: hash });
  if (error) return { status: "error", code: dbError(error.code) };
  return deliver(row.email as string, token);
}

export async function revokeInvite(formData: FormData) {
  const ctx = await owner();
  if (!ctx) redirect(`${TEAM}?error=owner`);
  const { error } = await ctx.supabase.rpc("revoke_invitation", { p_invite: String(formData.get("id") ?? "") });
  revalidatePath(TEAM);
  redirect(error ? `${TEAM}?error=${dbError(error.code)}` : `${TEAM}?done=revoked`);
}

// An owner changes someone's role. The database keeps at least one owner.
export async function changeRole(formData: FormData) {
  const ctx = await owner();
  if (!ctx) redirect(`${TEAM}?error=owner`);
  const role = String(formData.get("role") ?? "");
  if (!["owner", "admin", "staff"].includes(role)) redirect(`${TEAM}?error=failed`);
  const { error } = await ctx.supabase.rpc("change_member_role", { p_org: ctx.org.id, p_user: String(formData.get("user_id") ?? ""), p_role: role });
  revalidatePath("/dashboard", "layout");
  if (error) redirect(`${TEAM}?error=${error.code === "55000" ? "last_owner" : dbError(error.code)}`);
  redirect(`${TEAM}?done=role`);
}

export async function removeMember(formData: FormData) {
  const ctx = await owner();
  if (!ctx) redirect(`${TEAM}?error=owner`);
  const { error } = await ctx.supabase.rpc("remove_member", { p_org: ctx.org.id, p_user: String(formData.get("user_id") ?? "") });
  revalidatePath(TEAM);
  if (error) redirect(`${TEAM}?error=${error.code === "55000" ? "last_owner" : dbError(error.code)}`);
  // Someone who removed themselves no longer has an organization to look at.
  redirect(String(formData.get("user_id")) === ctx.user.id ? "/onboarding" : `${TEAM}?done=removed`);
}

// The invitee joins, from the invite link (token) or from the list shown after signing in (id).
export async function acceptInvite(formData: FormData) {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const token = String(formData.get("token") ?? "");
  const tokenHash = hashInviteToken(token);
  if (token && !tokenHash) redirect("/invite");
  const back = tokenHash ? `${invitePath(token)}&` : "/onboarding?";
  if (!data.user) redirect(back.slice(0, -1));
  const inviteId = String(formData.get("invite_id") ?? "");
  const result = await joinWithInvite(data.user, tokenHash ? { tokenHash } : { inviteId });
  if (!result.ok) redirect(`${back}error=${result.reason}`);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard");
}
