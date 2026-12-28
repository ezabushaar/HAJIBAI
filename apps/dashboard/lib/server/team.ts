import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { invitePath, normalizeEmail } from "../core/invites";
import { adminDb } from "./admin-db";
import { config, integrationStatus } from "./env";

// Staff invitations on the server. Team changes run as the signed-in owner, so the database checks
// the role itself. The server key is used only to send the invitation email, to read the emails of
// this organization's own members, and to let an invitee join after their sign-in is checked here.

export type Member = { userId: string; role: string; email: string | null; createdAt: string };
export type Invite = { id: string; email: string; createdAt: string; sentAt: string; expiresAt: string };

// Members of the signed-in user's organization. Row level security limits the list to that one
// organization; emails are then looked up for exactly those people and no one else.
export async function loadMembers(supabase: SupabaseClient, orgId: string): Promise<Member[]> {
  const { data } = await supabase
    .from("memberships")
    .select("user_id, role, created_at")
    .eq("organization_id", orgId)
    .order("created_at");
  const rows = (data ?? []) as Array<{ user_id: string; role: string; created_at: string }>;
  const emails = new Map<string, string>();
  if (integrationStatus().serverDatabase) {
    const db = adminDb();
    await Promise.all(
      rows.slice(0, 30).map(async (r) => {
        try {
          const { data: u } = await db.auth.admin.getUserById(r.user_id);
          if (u.user?.email) emails.set(r.user_id, u.user.email);
        } catch {
          // Shown as unknown, never guessed.
        }
      }),
    );
  }
  return rows.map((r) => ({ userId: r.user_id, role: r.role, email: emails.get(r.user_id) ?? null, createdAt: r.created_at }));
}

// Open invitations. Only owners can read them (row level security); anyone else gets none.
export async function loadInvites(supabase: SupabaseClient, orgId: string): Promise<Invite[]> {
  const { data } = await supabase
    .from("org_invitations")
    .select("id, email, created_at, sent_at, expires_at")
    .eq("organization_id", orgId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  return ((data ?? []) as Array<{ id: string; email: string; created_at: string; sent_at: string; expires_at: string }>).map((r) => ({
    id: r.id,
    email: r.email,
    createdAt: r.created_at,
    sentAt: r.sent_at,
    expiresAt: r.expires_at,
  }));
}

export type SendResult = { sent: true } | { sent: false; reason: "outbound_off" | "no_server_key" | "has_account" | "failed" };

// Emails the invitation through Supabase's own invite email, the same mail path as sign-in links.
// Nothing is sent unless ALLOW_REAL_OUTBOUND is on. Someone who already has an account cannot be
// sent a Supabase invite; the owner then passes the link on by hand.
export async function sendInviteEmail(email: string, origin: string, token: string): Promise<SendResult> {
  if (!config().allowRealOutbound) return { sent: false, reason: "outbound_off" };
  if (!integrationStatus().serverDatabase) return { sent: false, reason: "no_server_key" };
  try {
    const next = encodeURIComponent(invitePath(token));
    const { error } = await adminDb().auth.admin.inviteUserByEmail(email, { redirectTo: `${origin}/auth/callback?next=${next}` });
    if (!error) return { sent: true };
    return { sent: false, reason: error.code === "email_exists" ? "has_account" : "failed" };
  } catch {
    return { sent: false, reason: "failed" };
  }
}

export type OpenInvite = { id: string; email: string; orgName: string; expiresAt: string };

// The signed-in person's confirmed email, as the auth service reports it. Never from a form.
export function confirmedEmail(user: User): string | null {
  return user.email_confirmed_at ? normalizeEmail(user.email) : null;
}

// Open invitations waiting for this email address, for someone who signed in without the link.
export async function invitesForEmail(email: string): Promise<OpenInvite[]> {
  if (!integrationStatus().serverDatabase) return [];
  const { data } = await adminDb()
    .from("org_invitations")
    .select("id, email, expires_at, organizations(name)")
    .eq("email", email)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .limit(5);
  return ((data ?? []) as unknown as Array<{ id: string; email: string; expires_at: string; organizations: { name: string } | null }>).map(
    (r) => ({ id: r.id, email: r.email, orgName: r.organizations?.name ?? "", expiresAt: r.expires_at }),
  );
}

export type TokenInvite =
  | { state: "open"; id: string; orgName: string; role: "admin" | "staff"; forThisUser: boolean }
  | { state: "expired" | "revoked" | "used" | "invalid" };

// What a link's token points at. Expired and revoked links say so (design v6), so the person knows
// to ask for a new one; the organization name is never shown for a link that cannot be used.
export async function inviteByTokenHash(hash: string, email: string | null): Promise<TokenInvite> {
  if (!integrationStatus().serverDatabase) return { state: "invalid" };
  const { data } = await adminDb()
    .from("org_invitations")
    .select("id, email, role, expires_at, accepted_at, revoked_at, organizations(name, status)")
    .eq("token_hash", hash)
    .maybeSingle();
  const row = data as unknown as {
    id: string;
    email: string;
    role: string | null;
    expires_at: string;
    accepted_at: string | null;
    revoked_at: string | null;
    organizations: { name: string; status: string } | null;
  } | null;
  if (!row || row.organizations?.status !== "active") return { state: "invalid" };
  if (row.accepted_at) return { state: "used" };
  if (row.revoked_at) return { state: "revoked" };
  if (new Date(row.expires_at) <= new Date()) return { state: "expired" };
  return { state: "open", id: row.id, orgName: row.organizations.name, role: row.role === "admin" ? "admin" : "staff", forThisUser: !!email && row.email === email };
}

export type JoinResult = { ok: true } | { ok: false; reason: "invalid" | "other_email" | "has_org" | "unconfirmed" | "failed" };

// The invitee joins. The database takes the organization from the invitation row, checks the email
// matches, and marks the invitation used.
export async function joinWithInvite(user: User, by: { tokenHash: string } | { inviteId: string }): Promise<JoinResult> {
  const email = confirmedEmail(user);
  if (!email) return { ok: false, reason: "unconfirmed" };
  if (!integrationStatus().serverDatabase) return { ok: false, reason: "failed" };
  const { error } = await adminDb().rpc("accept_invitation", {
    p_user: user.id,
    p_email: email,
    p_token_hash: "tokenHash" in by ? by.tokenHash : null,
    p_invite: "inviteId" in by ? by.inviteId : null,
  });
  if (!error) return { ok: true };
  const reason = error.code === "P0002" ? "invalid" : error.code === "42501" ? "other_email" : error.code === "23505" ? "has_org" : "failed";
  return { ok: false, reason };
}
