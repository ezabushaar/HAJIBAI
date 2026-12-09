import { describe, expect, it } from "vitest";
import { defaultCallEmail, digestEmail, isCallEmail, wantsCallEmail } from "../apps/dashboard/lib/core/notify-prefs.js";

describe("who gets a call email", () => {
  it("keeps the old default when nobody chose", () => {
    expect(defaultCallEmail("owner")).toBe("every");
    expect(defaultCallEmail("admin")).toBe("every");
    expect(defaultCallEmail("member")).toBe("none");
    expect(wantsCallEmail("owner", null, false)).toBe(true);
    expect(wantsCallEmail("member", undefined, true)).toBe(false);
  });

  it("follows each person's choice", () => {
    expect(wantsCallEmail("owner", "none", true)).toBe(false);
    expect(wantsCallEmail("member", "every", false)).toBe(true);
    expect(wantsCallEmail("member", "urgent", false)).toBe(false);
    expect(wantsCallEmail("member", "urgent", true)).toBe(true);
    expect(wantsCallEmail("admin", "bogus", false)).toBe(true);
    expect(isCallEmail("loud")).toBe(false);
  });
});

describe("daily digest email", () => {
  it("shows the counts it was given and links to the dashboard", () => {
    const mail = digestEmail({ orgName: "Al Noor\nBcc: x", calls: 4, urgent: 1, newMessages: 2 }, "https://hajib.ai/");
    expect(mail.subject).toBe("Al Noor Bcc: x: 4 calls, 2 messages waiting");
    expect(mail.text).toContain("Calls in the last 24 hours: 4");
    expect(mail.text).toContain("Tagged urgent: 1");
    expect(mail.text).toContain("https://hajib.ai/dashboard/messages");
    expect(mail.html).not.toContain("<script");
  });

  it("says when the day was quiet and escapes names", () => {
    const mail = digestEmail({ orgName: "<b>Shop</b>", calls: 0, urgent: 0, newMessages: 0 }, "https://hajib.ai");
    expect(mail.subject).toBe("<b>Shop</b>: a quiet day");
    expect(mail.html).toContain("&lt;b&gt;Shop&lt;/b&gt;");
    expect(mail.text).not.toMatch(/—/);
  });

  it("uses one for a single call", () => {
    expect(digestEmail({ orgName: "A", calls: 1, urgent: 0, newMessages: 1 }, "x").subject).toBe("A: 1 call, 1 message waiting");
  });
});
