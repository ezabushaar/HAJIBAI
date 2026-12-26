import { describe, expect, it } from "vitest";
import { PACKS } from "../apps/dashboard/lib/core/packs";
import { PERSONAS } from "../apps/dashboard/lib/core/personas";

describe("industry packs", () => {
  it("fit the database limits and use real personas", () => {
    const personas = new Set(PERSONAS.map((p) => p.key));
    expect(new Set(PACKS.map((p) => p.key)).size).toBe(PACKS.length);
    for (const p of PACKS) {
      expect(personas.has(p.persona)).toBe(true);
      for (const r of p.reasons) {
        expect(r.title.length).toBeLessThanOrEqual(80);
        expect(r.instructions.length).toBeLessThanOrEqual(1000);
      }
      for (const s of p.services) {
        expect(s.minutes).toBeGreaterThanOrEqual(5);
        expect(s.minutes).toBeLessThanOrEqual(480);
        expect(s.name.length).toBeLessThanOrEqual(80);
      }
    }
  });
  it("serve many kinds of business, not one", () => {
    expect(PACKS.length).toBeGreaterThanOrEqual(8);
  });
});
