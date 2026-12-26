import { describe, expect, it } from "vitest";
import { byMemorable, memorableScore } from "../apps/dashboard/lib/core/memorable.js";

describe("memorable numbers", () => {
  it("scores easy numbers above ordinary ones", () => {
    const ordinary = memorableScore("+13175829164");
    for (const easy of ["+13175557000", "+13174447777", "+13172001234", "+13179004545", "+13175551221"]) {
      expect(memorableScore(easy), easy).toBeGreaterThan(ordinary);
    }
  });

  it("puts the easiest first and keeps a stable order for ties", () => {
    const list = ["+13175829164", "+13174447777", "+13175557000", "+13176831592"].map((e164) => ({ e164 }));
    const sorted = byMemorable(list).map((n) => n.e164);
    expect(sorted.slice(0, 2)).toEqual(["+13174447777", "+13175557000"]);
    expect(sorted.slice(2)).toEqual(["+13175829164", "+13176831592"].sort((a, b) => memorableScore(b) - memorableScore(a) || a.localeCompare(b)));
  });

  it("does not crash on short input", () => {
    expect(memorableScore("317")).toBe(0);
  });
});
