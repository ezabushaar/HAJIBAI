import { describe, expect, it } from "vitest";
import { KIND_LABELS, KIND_NEXT, serviceInput } from "../apps/dashboard/lib/core/menu.js";

const form = (v: Record<string, string>) => ({ get: (k: string) => v[k] ?? null });

describe("service menu input", () => {
  it("keeps the owner's words, tidied", () => {
    expect(serviceInput(form({ name: "  Hair   cut ", price: " from $25 ", description: "" }))).toEqual({
      name: "Hair cut",
      price: "from $25",
      description: "",
    });
  });

  it("needs a name and keeps fields short", () => {
    expect(serviceInput(form({ name: " " }))).toBeNull();
    expect(serviceInput(form({ name: "x".repeat(121) }))).toBeNull();
    expect(serviceInput(form({ name: "x", price: "9".repeat(61) }))).toBeNull();
    expect(serviceInput(form({ name: "x", description: "d".repeat(301) }))).toBeNull();
  });

  it("labels the new message kinds and says nothing was booked", () => {
    expect(KIND_LABELS.appointment).toBe("Appointment request");
    expect(KIND_NEXT.order).toContain("No total was given");
    expect(KIND_LABELS.message).toBeUndefined();
  });
});
