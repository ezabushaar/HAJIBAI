import { describe, expect, it } from "vitest";
import { outcomeLabel, parseContact, staffIntro } from "../apps/dashboard/lib/core/transfer.js";

describe("live transfer copy and checks", () => {
  it("while the switch is off, the staff page never says calls are transferred", () => {
    const text = staffIntro(false);
    expect(text).toMatch(/switched off/);
    expect(text).toMatch(/takes a message/);
    expect(text).not.toMatch(/\u2014/);
    expect(text).not.toMatch(/can connect/);
  });

  it("once the owner turns it on, it says what happens when nobody answers", () => {
    const text = staffIntro(true);
    expect(text).toMatch(/can connect/);
    expect(text).toMatch(/takes a message/);
    expect(text).not.toMatch(/\u2014/);
  });

  it("a contact needs a name and a phone number in a form the agent can dial", () => {
    expect(parseContact({ name: "  Front desk ", role: " Office ", phone: "(317) 555-0101" })).toEqual({
      ok: true,
      contact: { display_name: "Front desk", role_label: "Office", phone_e164: "+13175550101" },
    });
    expect(parseContact({ name: "Imam", role: "", phone: "+966 50 123 4567" })).toEqual({
      ok: true,
      contact: { display_name: "Imam", role_label: "", phone_e164: "+966501234567" },
    });
    expect(parseContact({ name: "", role: "", phone: "3175550101" })).toEqual({ ok: false, error: "contact" });
    expect(parseContact({ name: "x".repeat(81), role: "", phone: "3175550101" })).toEqual({ ok: false, error: "contact" });
    expect(parseContact({ name: "Desk", role: "", phone: "12" })).toEqual({ ok: false, error: "number" });
  });

  it("names every outcome the voice agent records, in plain words", () => {
    for (const o of ["connected", "busy", "no_answer", "rejected", "failed", "not_attempted"]) {
      expect(outcomeLabel(o)).not.toBe(o);
    }
    expect(outcomeLabel("something new")).toBe("something new");
  });
});
