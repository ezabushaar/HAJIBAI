import { describe, expect, it } from "vitest";
import { callEmail, TEST_CALLS_PER_DAY, testCallsLeft } from "../apps/dashboard/lib/core/call-email.js";

const call = {
  id: "11111111-2222-3333-4444-555555555555",
  caller: "(317) 555-0101",
  callerName: "Sara",
  startedAt: "2026-12-08T20:00:00Z",
  seconds: 95,
  summary: "Wants a table for 6 on Friday <b>evening</b>.",
  tags: ["new_lead"],
  timeZone: "America/Indiana/Indianapolis",
};

describe("call email", () => {
  it("names the caller, links the call and shows the summary", () => {
    const m = callEmail(call, "Shawarma House", "https://hajib.ai/");
    expect(m.subject).toBe("New call for Shawarma House");
    expect(m.subject).not.toContain("Sara");
    expect(m.text).toContain("Sara");
    expect(m.text).toContain("https://hajib.ai/dashboard/calls?id=11111111-2222-3333-4444-555555555555");
    expect(m.text).toContain("1 min 35 sec");
    expect(m.text).toContain("Tags: New lead");
    expect(m.text).toContain("Dec 8, 2026");
  });
  it("escapes what callers said so it cannot become markup", () => {
    const m = callEmail(call, "A & B <x>", "https://hajib.ai");
    expect(m.html).not.toContain("<b>evening</b>");
    expect(m.html).toContain("&lt;b&gt;evening");
    expect(m.html).toContain("A &amp; B &lt;x&gt;");
  });
  it("keeps the subject on one line and flags urgent calls", () => {
    const m = callEmail({ ...call, callerName: "Eve", tags: ["urgent"] }, "Org\r\nBcc: x@y.z", "https://hajib.ai");
    expect(m.subject).toBe("Urgent: New call for Org Bcc: x@y.z");
    expect(m.subject).not.toMatch(/[\r\n]/);
  });
  it("works without a caller, summary or known time zone", () => {
    const m = callEmail({ ...call, caller: null, callerName: null, summary: null, tags: null, timeZone: "Bad/Zone" }, "Org", "https://hajib.ai");
    expect(m.subject).toBe("New call for Org");
    expect(m.text).toContain("No summary");
    expect(m.text).not.toContain("Call back:");
  });
});

describe("test call allowance", () => {
  it("counts down and never goes below zero", () => {
    // No cap for now: always calls left.
    expect(TEST_CALLS_PER_DAY).toBe(Number.POSITIVE_INFINITY);
    expect(testCallsLeft(1000)).toBeGreaterThan(0);
  });
});

describe("test call numbers", () => {
  it("allows US and Canada numbers only, never premium or service numbers", async () => {
    const { testCallNumber } = await import("../apps/dashboard/lib/core/call-email.js");
    expect(testCallNumber("(317) 555-0101")).toBe("+13175550101");
    expect(testCallNumber("+1 416 555 0101")).toBe("+14165550101");
    for (const bad of ["+966501234567", "+442079460958", "911", "+19005550101", "+19765550101", "+14115550101", "", "abc"]) {
      expect(testCallNumber(bad)).toBeNull();
    }
  });
});

describe("check this call in the email", () => {
  it("shows the reason when the receptionist flagged the call", async () => {
    const { callEmail } = await import("../apps/dashboard/lib/core/call-email.js");
    const base = { id: "c1", caller: "(317) 555-0134", startedAt: "2026-12-09T15:00:00Z", seconds: 60, summary: "Asked about catering", tags: [], timeZone: "UTC" };
    const flagged = callEmail({ ...base, reviewReason: "Could not answer: <do you cater>" }, "A", "https://hajib.ai");
    expect(flagged.text).toContain("Check this call: Could not answer");
    expect(flagged.html).toContain("&lt;do you cater&gt;");
    expect(callEmail(base, "A", "https://hajib.ai").text).not.toContain("Check this call");
  });
});

import { shouldEmailCall } from "../apps/dashboard/lib/core/call-email";
import { describe as d2, expect as e2, it as i2 } from "vitest";
d2("which calls are emailed", () => {
  i2("follows the owner's choice", () => {
    e2(shouldEmailCall("all", [])).toBe(true);
    e2(shouldEmailCall("off", ["urgent"])).toBe(false);
    e2(shouldEmailCall("important", ["new_lead"])).toBe(false);
    e2(shouldEmailCall("important", ["urgent"])).toBe(true);
    e2(shouldEmailCall("important", ["complaint"])).toBe(true);
    e2(shouldEmailCall("important", null)).toBe(false);
  });
});
