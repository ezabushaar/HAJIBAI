import { describe, expect, it } from "vitest";
import nextConfig from "../apps/dashboard/next.config";

// The live demo (/try), the setup test call and the team phone talk through the browser's microphone.
// The site's own Permissions-Policy must let its pages use it, and nothing else may embed or use it.
describe("security headers", () => {
  it("let the site's own pages use the microphone, and no one else", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/((?!chat/).*)")!;
    const policy = all.headers.find((h) => h.key === "Permissions-Policy")!.value;
    expect(policy).toContain("microphone=(self)");
    expect(policy).toContain("camera=()");
    expect(policy).toContain("payment=()");
    const csp = all.headers.find((h) => h.key === "Content-Security-Policy")!.value;
    expect(csp).toContain("frame-ancestors 'none'");
  });
  it("lets only the website chat window be framed by other sites", async () => {
    const rules = await nextConfig.headers!();
    const chat = rules.find((r) => r.source === "/chat/:path*")!;
    expect(chat.headers.some((h) => h.key === "X-Frame-Options")).toBe(false);
    expect(chat.headers.find((h) => h.key === "Content-Security-Policy")!.value).toContain("frame-ancestors *");
  });
});
