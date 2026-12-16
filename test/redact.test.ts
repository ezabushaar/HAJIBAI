import { describe, expect, it } from "vitest";
import { redactKeys } from "../apps/dashboard/lib/core/redact.js";

describe("redactKeys", () => {
  it("hides live and test keys that Stripe repeats in an error", () => {
    const msg = "The provided key 'rk_live_51Abc***xyz9' does not have the required permissions";
    expect(redactKeys(msg)).toBe("The provided key 'rk_live_[hidden]' does not have the required permissions");
    expect(redactKeys("sk_test_12345 and pk_live_abc")).toBe("sk_test_[hidden] and pk_live_[hidden]");
  });
  it("leaves ordinary messages alone", () => {
    const msg = "In order to use Checkout, you must set an account or business name.";
    expect(redactKeys(msg)).toBe(msg);
  });
});
