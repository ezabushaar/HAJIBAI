import { describe, expect, it } from "vitest";
import { createOutboundProfile, enableConnectionOutbound, outboundCredentials, OUTBOUND_DAILY_CAP_USD } from "../apps/dashboard/lib/core/telnyx";

type Sent = { url: string; method: string; body: Record<string, unknown> };
function fake(reply: unknown) {
  const sent: Sent[] = [];
  const f = async (url: string, init?: { method?: string; body?: string }) => {
    sent.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body) : {} });
    return new Response(JSON.stringify(reply), { status: 200 });
  };
  return { sent, f: f as never };
}

describe("Telnyx outbound", () => {
  it("makes a profile for US and Canada with a daily cap", async () => {
    const { sent, f } = fake({ data: { id: "ovp1" } });
    expect(await createOutboundProfile({ apiKey: "k" }, f, "HAJIB")).toBe("ovp1");
    expect(sent[0].url).toMatch(/\/outbound_voice_profiles$/);
    expect(sent[0].body).toMatchObject({ whitelisted_destinations: ["US", "CA"], daily_spend_limit: OUTBOUND_DAILY_CAP_USD, daily_spend_limit_enabled: true });
  });

  it("puts the profile and credentials on the connection", async () => {
    const { sent, f } = fake({ data: {} });
    await enableConnectionOutbound({ apiKey: "k" }, f, "c1", "ovp1", "hajibuser", "pw");
    expect(sent[0]).toMatchObject({ method: "PATCH", body: { user_name: "hajibuser", password: "pw", outbound: { outbound_voice_profile_id: "ovp1" } } });
    expect(sent[0].url).toMatch(/\/fqdn_connections\/c1$/);
  });

  it("makes letter and digit credentials of the right length", () => {
    const { userName, password } = outboundCredentials((n) => crypto.getRandomValues(new Uint8Array(n)));
    expect(userName).toMatch(/^hajib[a-z0-9]{10}$/);
    expect(password).toMatch(/^[A-Za-z0-9]{32}$/);
  });
});
