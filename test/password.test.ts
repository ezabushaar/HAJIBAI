import { describe, expect, it } from "vitest";
import { authNextPath } from "../apps/dashboard/lib/core/invites.js";
import { passwordProblem } from "../apps/dashboard/lib/core/password.js";

describe("password rules", () => {
  it("needs 10 to 72 bytes and not one repeated character", () => {
    expect(passwordProblem("short")).toBe("weak");
    expect(passwordProblem("aaaaaaaaaaaa")).toBe("weak");
    expect(passwordProblem("correct horse battery")).toBeNull();
    expect(passwordProblem("x".repeat(9) + "y".repeat(64))).toBe("long");
    expect(passwordProblem("كلمة سر قوية جدا")).toBeNull();
  });
});

describe("where a sign-in link may lead", () => {
  it("allows only the reset page or an invitation", () => {
    expect(authNextPath("/reset-password")).toBe("/reset-password");
    expect(authNextPath("/dashboard")).toBeNull();
    expect(authNextPath("//evil.example/reset-password")).toBeNull();
    expect(authNextPath("/reset-password?x=1")).toBeNull();
  });
});
