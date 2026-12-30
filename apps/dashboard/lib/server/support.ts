import "server-only";

import { cookies, headers } from "next/headers";
import { esc } from "@/lib/core/email-layout";
import { adminDb } from "./admin-db";
import { config } from "./env";
import { sendMail } from "./mailer";

export const SUPPORT_COOKIE = "hajib_support";
export const SUPPORT_MINUTES = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SupportSession = { id: string; organization_id: string; reason: string; expires_at: string; org_name: string };

// The open support session named by this browser's cookie, for this person only.
export async function activeSupport(userId: string): Promise<SupportSession | null> {
  const id = (await cookies()).get(SUPPORT_COOKIE)?.value ?? "";
  if (!UUID.test(id) || !config().serviceKey) return null;
  const { data } = await adminDb()
    .from("support_sessions")
    .select("id, organization_id, reason, expires_at, ended_at, staff_user_id, organizations(name)")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.staff_user_id !== userId || data.ended_at || new Date(data.expires_at as string) <= new Date()) return null;
  const org = data.organizations as unknown as { name: string } | null;
  return { id: data.id as string, organization_id: data.organization_id as string, reason: data.reason as string, expires_at: data.expires_at as string, org_name: org?.name ?? "" };
}

// Every dashboard page opened during a session is written down for the owner to see.
export async function logSupportView(sessionId: string) {
  const path = ((await headers()).get("x-hajib-path") ?? "/dashboard").slice(0, 300);
  await adminDb().from("support_views").insert({ session_id: sessionId, path });
}

// Starts a session (the caller has already checked the person is a platform admin) and tells the
// business's owners and admins by email.
export async function startSupport(orgId: string, staff: { id: string; email: string }, reason: string): Promise<string | null> {
  const db = adminDb();
  // One open session per person: any earlier one ends now.
  await db.from("support_sessions").update({ ended_at: new Date().toISOString() }).eq("staff_user_id", staff.id).is("ended_at", null);
  const now = Date.now();
  const { data, error } = await db
    .from("support_sessions")
    .insert({
      organization_id: orgId,
      staff_user_id: staff.id,
      staff_email: staff.email.toLowerCase().slice(0, 254),
      reason: reason.slice(0, 300),
      started_at: new Date(now).toISOString(),
      expires_at: new Date(now + SUPPORT_MINUTES * 60_000).toISOString(),
    })
    .select("id")
    .maybeSingle();
  if (error || !data) return null;
  (await cookies()).set(SUPPORT_COOKIE, data.id as string, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SUPPORT_MINUTES * 60 });
  await tellOwners(orgId, reason);
  return data.id as string;
}

export async function endSupport(userId: string) {
  const id = (await cookies()).get(SUPPORT_COOKIE)?.value ?? "";
  if (UUID.test(id)) {
    await adminDb().from("support_sessions").update({ ended_at: new Date().toISOString() }).eq("id", id).eq("staff_user_id", userId).is("ended_at", null);
  }
  (await cookies()).delete(SUPPORT_COOKIE);
}

async function tellOwners(orgId: string, reason: string) {
  const db = adminDb();
  const [{ data: org }, { data: members }] = await Promise.all([
    db.from("organizations").select("name").eq("id", orgId).maybeSingle(),
    db.from("memberships").select("user_id").eq("organization_id", orgId).in("role", ["owner", "admin"]).limit(5),
  ]);
  const emails: string[] = [];
  for (const m of members ?? []) {
    const { data } = await db.auth.admin.getUserById(m.user_id as string);
    if (data.user?.email) emails.push(data.user.email);
  }
  const name = String(org?.name ?? "your business");
  const link = `${config().siteUrl.replace(/\/$/, "")}/dashboard/settings/team#support`;
  const text = [
    `HAJIB support opened the ${name} dashboard to help.`,
    `Reason: ${reason}`,
    `Access closes by itself after ${SUPPORT_MINUTES} minutes. Support cannot change your settings, billing, phone number or team.`,
    `See every page they opened: ${link}`,
  ].join("\n\n");
  const html = `<p>HAJIB support opened the <strong>${esc(name)}</strong> dashboard to help.</p><p><strong>Reason:</strong> ${esc(reason)}</p><p>Access closes by itself after ${SUPPORT_MINUTES} minutes. Support cannot change your settings, billing, phone number or team.</p><p><a href="${esc(link)}">See every page they opened</a></p>`;
  await sendMail(emails, { subject: `HAJIB support is viewing ${name}`.slice(0, 120), text, html }).catch(() => false);
}

export type SupportVisit = { id: string; staff_email: string; reason: string; started_at: string; ended_at: string | null; expires_at: string; pages: string[] };

// For the owner's Team page: the last sessions on their business and the pages opened.
export async function supportVisits(supabase: { from: (t: string) => any }): Promise<SupportVisit[]> {
  const { data } = await supabase.from("support_sessions").select("id, staff_email, reason, started_at, ended_at, expires_at, support_views(path, at)").order("started_at", { ascending: false }).limit(10);
  return ((data ?? []) as Array<SupportVisit & { support_views: Array<{ path: string }> | null }>).map((s) => ({
    ...s,
    pages: [...new Set((s.support_views ?? []).map((v) => v.path))].slice(0, 20),
  }));
}
