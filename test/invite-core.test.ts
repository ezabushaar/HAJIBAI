import { describe, expect, it } from "vitest";
import {
  canManageTeam,
  hashInviteToken,
  inviteLink,
  invitePath,
  newInviteToken,
  normalizeEmail,
  mayCreateAccount,
  safeNextPath,
  tokenFromNextPath,
} from "../apps/dashboard/lib/core/invites.js";

describe("invite tokens", () => {
  it("makes a long random token and stores only its hash", () => {
    const a = newInviteToken();
    const b = newInviteToken();
    expect(a.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.token).not.toBe(b.token);
    expect(hashInviteToken(a.token)).toBe(a.hash);
    expect(a.hash).not.toContain(a.token);
  });

  it.each(["", "short", "x".repeat(44), "a".repeat(42) + "!", null, undefined])("refuses a malformed token: %j", (t) => {
    expect(hashInviteToken(t)).toBeNull();
  });
});

describe("email addresses", () => {
  it("trims and lowercases", () => {
    expect(normalizeEmail("  New.Person@Example.COM ")).toBe("new.person@example.com");
  });

  it.each(["", "no-at-sign", "a@b", "a b@example.com", `${"x".repeat(250)}@example.com`, null])("refuses %j", (e) => {
    expect(normalizeEmail(e)).toBeNull();
  });
});

describe("who manages the team", () => {
  it("is the owner only", () => {
    expect(canManageTeam("owner")).toBe(true);
    for (const role of ["admin", "staff", "member", ""]) expect(canManageTeam(role)).toBe(false);
  });
});

describe("where a sign-in link may send someone next", () => {
  const { token } = newInviteToken();

  it("allows only the invite page with a well-formed token", () => {
    expect(safeNextPath(invitePath(token))).toBe(`/invite?token=${token}`);
  });

  it.each([
    null,
    "",
    "/dashboard",
    "https://evil.example/invite?token=x",
    "//evil.example/invite",
    "/invite?token=short",
    `/invite?token=${"a".repeat(43)}&next=//evil.example`,
    "/invite/../admin",
  ])("refuses %j", (next) => {
    expect(safeNextPath(next)).toBeNull();
  });

  it("builds the copyable link on our own address", () => {
    expect(inviteLink("https://hajib.ai", token)).toBe(`https://hajib.ai/invite?token=${token}`);
  });
});

describe("closed signups and invitations", () => {
  const token = newInviteToken().token;

  it("reads the token back out of a safe next path only", () => {
    expect(tokenFromNextPath(invitePath(token))).toBe(token);
    expect(tokenFromNextPath("/dashboard")).toBeNull();
    expect(tokenFromNextPath(null)).toBeNull();
  });

  it("creates accounts freely while signups are open", () => {
    expect(mayCreateAccount(true, null)).toBe(true);
  });

  it("while closed, creates an account only for an open invitation made out to that email", () => {
    expect(mayCreateAccount(false, null)).toBe(false);
    expect(mayCreateAccount(false, { state: "invalid" })).toBe(false);
    expect(mayCreateAccount(false, { state: "open", forThisUser: false })).toBe(false);
    expect(mayCreateAccount(false, { state: "open", forThisUser: true })).toBe(true);
  });
});
