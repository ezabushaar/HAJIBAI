import { describe, expect, it } from "vitest";
import { personasFor } from "../apps/dashboard/lib/core/personas.js";
const keys = (t: string, c?: string) => personasFor(t, c).map((p) => p.key);
describe("personasFor", () => {
  it("hides the masjid persona from a wholesaler", () => expect(keys("wholesale")).toEqual(["front_desk", "sales"]));
  it("gives a masjid no sales rep", () => expect(keys("masjid")).toEqual(["front_desk", "masjid"]));
  it("keeps a chosen persona visible", () => expect(keys("wholesale", "masjid")).toContain("masjid"));
});
