import { describe, expect, it } from "vitest";
import { fixRange } from "../apps/dashboard/lib/core/hour-range.js";

describe("fixRange", () => {
  it("keeps a good range", () => expect(fixRange(9, 17, 0, 24)).toEqual([9, 17]));
  it("swaps a reversed range", () => expect(fixRange(17, 9, 0, 24)).toEqual([9, 17]));
  it("widens an empty range", () => {
    expect(fixRange(10, 10, 8, 21)).toEqual([10, 11]);
    expect(fixRange(21, 21, 8, 21)).toEqual([20, 21]);
  });
  it("clamps Hajib's calls to 8 am to 9 pm", () => expect(fixRange(6, 23, 8, 21)).toEqual([8, 21]));
});
