import { describe, expect, it } from "vitest";
import { intentOf, ruleInput, staffInput } from "../apps/dashboard/lib/core/staff.js";

const form = (v: Record<string, string | string[]>) => ({
  get: (k: string) => (Array.isArray(v[k]) ? (v[k] as string[])[0] : (v[k] ?? null)),
  getAll: (k: string) => (Array.isArray(v[k]) ? (v[k] as string[]) : v[k] ? [v[k]] : []),
});
const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";

describe("staff and transfer rules", () => {
  it("a person needs a name and a real number", () => {
    expect(staffInput(form({ display_name: " Sara ", role_label: "Sales", phone: "(317) 555-0123", approved: "on" }))).toEqual({
      display_name: "Sara",
      role_label: "Sales",
      phone_e164: "+13175550123",
      approved: true,
    });
    expect(staffInput(form({ display_name: "Sara", phone: "12" }))).toBeNull();
    expect(staffInput(form({ display_name: "", phone: "3175550123" }))).toBeNull();
    expect(staffInput(form({ display_name: "Sara", phone: "3175550123" }))?.approved).toBe(false);
  });

  it("reasons are short lower case words", () => {
    expect(intentOf("  Wholesale Orders! ")).toBe("wholesale orders");
    expect(intentOf("***")).toBeNull();
  });

  it("a rule names a reason, people, a schedule it knows and a fallback", () => {
    expect(ruleInput(form({ intent: "Sales", contact: [A, B, A, "nope"], hours: "office", fallback: "voicemail", priority: "2" }), ["office"])).toEqual({
      intent: "sales",
      contact_ids: [A, B],
      hours_label: "office",
      fallback: "voicemail",
      priority: 2,
    });
    expect(ruleInput(form({ intent: "sales", contact: [A], hours: "" }), [])?.hours_label).toBeNull();
    expect(ruleInput(form({ intent: "sales", contact: [A], hours: "night" }), ["office"])).toBeNull();
    expect(ruleInput(form({ intent: "sales", contact: [] }), [])).toBeNull();
    expect(ruleInput(form({ intent: "sales", contact: [A], fallback: "page_me" }), [])).toBeNull();
    expect(ruleInput(form({ intent: "sales", contact: [A], priority: "0" }), [])).toBeNull();
  });
});
