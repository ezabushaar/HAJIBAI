import { describe, expect, it } from "vitest";
import { overlaysOf, stateOf } from "../apps/dashboard/lib/core/area-codes.js";

describe("area codes", () => {
  it("finds the Indianapolis overlay and state", () => {
    expect(overlaysOf("317")).toEqual(["463"]);
    expect(stateOf("317")).toBe("IN");
  });
  it("returns nothing for unknown codes", () => {
    expect(overlaysOf("999")).toEqual([]);
    expect(stateOf("999")).toBeNull();
  });
});
