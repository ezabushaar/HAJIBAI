import { describe, expect, it } from "vitest";
import { idleExpired, logLine, parseIdleMinutes, redact } from "../apps/dashboard/lib/core/log-safety.js";

describe("redact", () => {
  it("removes keys, tokens, emails and phone numbers", () => {
    const fake = ["sk", "live", "abcdefghijklmnop"].join("_");
    expect(redact(`key ${fake} failed`)).toBe("key [key] failed");
    expect(redact("mail sam@example.com now")).toBe("mail [email] now");
    expect(redact("call +1 (317) 555-0100 back")).toBe("call [phone] back");
    expect(redact("jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghij")).toBe("jwt [token]");
  });

  it("keeps ids readable", () => {
    expect(redact("org aaaaaaaa-0000-0000-0000-000000000001 failed")).toBe("org aaaaaaaa-0000-0000-0000-000000000001 failed");
  });

  it("keeps ordinary text and short numbers", () => {
    expect(redact("order 42 failed after 3 tries")).toBe("order 42 failed after 3 tries");
  });

  it("cuts very long text", () => {
    expect(redact("x".repeat(900))).toHaveLength(503);
  });
});

describe("logLine", () => {
  it("is JSON with the request id and no secret fields", () => {
    const line = JSON.parse(logLine("stripe webhook failed", { event_type: "invoice.paid", apiKey: "abc", email: "a@b.co", tries: 2 }, "iad1::abc"));
    expect(line).toEqual({ event: "stripe webhook failed", request_id: "iad1::abc", event_type: "invoice.paid", apiKey: "[removed]", email: "[email]", tries: 2 });
  });
});

describe("admin idle timeout", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  it("reads the setting within bounds", () => {
    expect(parseIdleMinutes(undefined)).toBe(60);
    expect(parseIdleMinutes("30")).toBe(30);
    expect(parseIdleMinutes("2")).toBe(60);
    expect(parseIdleMinutes("abc")).toBe(60);
  });

  it("expires only after the idle time, and never without a valid stamp", () => {
    expect(idleExpired(String(now - 59 * 60_000), now, 60)).toBe(false);
    expect(idleExpired(String(now - 61 * 60_000), now, 60)).toBe(true);
    expect(idleExpired(undefined, now, 60)).toBe(false);
    expect(idleExpired("garbage", now, 60)).toBe(false);
  });
});
