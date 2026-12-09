import { describe, expect, it } from "vitest";
import { changeNote } from "../apps/dashboard/lib/core/site-change.js";

describe("website change note", () => {
  it("says what changed", () => {
    expect(changeNote({ added: 2, removed: 1 })).toBe(
      "Your website changed: 2 new or changed pieces wait for your approval; 1 approved piece is no longer on the site and was taken out.",
    );
    expect(changeNote({ added: 1, removed: 0 })).toBe("Your website changed: 1 new or changed piece waits for your approval.");
  });

  it("says nothing when nothing changed", () => {
    expect(changeNote({ added: 0, removed: 0 })).toBeNull();
    expect(changeNote({})).toBeNull();
    expect(changeNote(null)).toBeNull();
  });

  it("explains a failed read", () => {
    expect(changeNote({ problem: "robots" })).toBe("Last weekly read failed: the site asks robots not to read it. What you approved before is still used.");
    expect(changeNote({ problem: "odd" })).toContain("could not be read");
  });
});
