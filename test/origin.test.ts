import { describe, expect, it } from "vitest";
import { parseHosts, pickOrigin } from "../apps/dashboard/lib/core/origin.js";

const SITE = "https://hajibai-dashboard.vercel.app";
const OURS = parseHosts("hajib.ai, www.hajib.ai");

describe("which address a visitor is sent back to", () => {
  it("stays on the brand domain when that is where they are", () => {
    expect(pickOrigin("hajib.ai", SITE, OURS)).toBe("https://hajib.ai");
    expect(pickOrigin("WWW.HAJIB.AI", SITE, OURS)).toBe("https://www.hajib.ai");
  });

  it("stays on the hosting address when that is where they are", () => {
    expect(pickOrigin("hajibai-dashboard.vercel.app", SITE, OURS)).toBe(SITE);
  });

  it("keeps plain http for a local machine", () => {
    expect(pickOrigin("localhost:3000", "http://localhost:3000/", [])).toBe("http://localhost:3000");
  });

  it.each([
    "evil.example",
    "hajib.ai.evil.example",
    "evilhajib.ai",
    "hajib.ai@evil.example",
    "hajib.ai/evil.example",
    "hajib.ai evil.example",
    "hajib.ai\r\nx-injected: 1",
    "",
    null,
    undefined,
  ])("never echoes an address that is not ours: %j", (host) => {
    expect(pickOrigin(host, SITE, OURS)).toBe(SITE);
  });

  it("ignores junk in the list of our own addresses", () => {
    expect(parseHosts(" hajib.ai ,, https://x.example, a b ,WWW.Hajib.AI")).toEqual(["hajib.ai", "www.hajib.ai"]);
    expect(parseHosts(undefined)).toEqual([]);
  });

  it("falls back safely when the configured address is broken", () => {
    expect(pickOrigin("hajib.ai", "not a url", OURS)).toBe("not a url");
  });
});
