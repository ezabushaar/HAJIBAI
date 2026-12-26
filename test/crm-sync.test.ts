import { describe, expect, it } from "vitest";
import { noteText, syncGoHighLevel, syncHubSpot } from "../apps/dashboard/lib/core/crm-sync";

const call = { phone: "+13175550101", name: "Sam Lee", summary: "Wants a quote.", startedAt: "2027-01-04T15:00:00Z", minutes: 3, business: "Acme" };

const fake = (replies: unknown[]) => {
  const calls: Array<{ url: string; body: unknown; headers: Record<string, string> }> = [];
  const f = async (url: string, init?: { body?: string; headers?: Record<string, string> }) => {
    calls.push({ url, body: init?.body ? JSON.parse(init.body) : undefined, headers: init?.headers ?? {} });
    return new Response(JSON.stringify(replies.shift() ?? {}), { status: 200 });
  };
  return { f: f as never, calls };
};

describe("CRM sync", () => {
  it("writes a short note", () => {
    expect(noteText(call)).toContain("Wants a quote.");
  });
  it("HubSpot: adds a contact when none matches, then a note on it", async () => {
    const { f, calls } = fake([{ results: [] }, { id: "c9" }, { id: "n1" }]);
    expect(await syncHubSpot(f, "tok", call)).toBe("c9");
    expect(calls[1].body).toMatchObject({ properties: { phone: "+13175550101", firstname: "Sam", lastname: "Lee" } });
    expect(calls[2].url).toMatch(/\/crm\/v3\/objects\/notes$/);
    expect(JSON.stringify(calls[2].body)).toContain('"id":"c9"');
  });
  it("HubSpot: reuses a matching contact", async () => {
    const { f, calls } = fake([{ results: [{ id: "c1" }] }, { id: "n1" }]);
    expect(await syncHubSpot(f, "tok", call)).toBe("c1");
    expect(calls).toHaveLength(2);
  });
  it("GoHighLevel: upserts then notes, with the API version header", async () => {
    const { f, calls } = fake([{ contact: { id: "g1" } }, { note: {} }]);
    expect(await syncGoHighLevel(f, "tok", "LOC123", call)).toBe("g1");
    expect(calls[0].body).toMatchObject({ locationId: "LOC123", phone: "+13175550101" });
    expect(calls[0].headers.Version).toBe("2021-07-28");
    expect(calls[1].url).toMatch(/\/contacts\/g1\/notes$/);
  });
});
