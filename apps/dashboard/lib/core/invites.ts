import { createHash, randomBytes } from "node:crypto";

// Staff invitations: the pieces that need no database or network, so they are easy to test.
// Server code only (it uses node:crypto).

// 32 random bytes, written as 43 URL-safe characters.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A new invitation link token. Only the hash is stored, so reading the database does not give
// anyone a working link. The token itself goes into the link and nowhere else.
export function newInviteToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: createHash("sha256").update(token).digest("hex") };
}

export function hashInviteToken(token: string | null | undefined): string | null {
  if (!token || !TOKEN.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}

// Same rule as the database: trimmed, lowercase, at most 254 characters, one @ and a dot after it.
export function normalizeEmail(value: string | null | undefined): string | null {
  const email = (value ?? "").trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL.test(email)) return null;
  return email;
}

// Inviting, resending, revoking and removing people is for owners only.
export const canManageTeam = (role: string) => role === "owner";

export const invitePath = (token: string) => `/invite?token=${token}`;

export const inviteLink = (origin: string, token: string) => `${origin.replace(/\/$/, "")}${invitePath(token)}`;

// Where the sign-in callback may send someone after the link: the invite page with a well-formed
// token, and nothing else. Anything else falls back to the dashboard.
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  const m = /^\/invite\?token=([A-Za-z0-9_-]{43})$/.exec(next);
  return m ? invitePath(m[1]!) : null;
}

// Where an emailed sign-in link may lead after signing in: an invitation, or the page that sets a
// new password after a reset link. Nothing else, so a link can never send someone off the site.
const AUTH_NEXT = new Set(["/reset-password"]);
export function authNextPath(next: string | null | undefined): string | null {
  if (next && AUTH_NEXT.has(next)) return next;
  return safeNextPath(next);
}

// The token inside a safe next path, or null.
export function tokenFromNextPath(next: string | null | undefined): string | null {
  const safe = safeNextPath(next);
  return safe ? safe.slice("/invite?token=".length) : null;
}

// While signups are closed, a sign-in link may still create an account for someone holding an open
// invitation made out to that exact email address. Everyone else needs an account already.
export function mayCreateAccount(signupsOpen: boolean, invite: { state: string; forThisUser?: boolean } | null): boolean {
  if (signupsOpen) return true;
  return !!invite && invite.state === "open" && invite.forThisUser === true;
}
