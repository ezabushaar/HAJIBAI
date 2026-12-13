import { describe, expect, it } from "vitest";
import nextConfig from "../apps/dashboard/next.config";

// The live demo (/try), the setup test call and the team phone talk through the browser's microphone.
// The site's own Permissions-Policy must let its pages use it, and nothing else may embed or use it.
describe("security headers", () => {
  it("let the site's own pages use the microphone, and no one else", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*")!;
    const policy = all.headers.find((h) => h.key === "Permissions-Policy")!.value;
    expect(policy).toContain("microphone=(self)");
    expect(policy).toContain("camera=()");
    expect(policy).toContain("payment=()");
    const csp = all.headers.find((h) => h.key === "Content-Security-Policy")!.value;
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
