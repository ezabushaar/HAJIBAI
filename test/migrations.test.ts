import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Several people and sessions add migrations at once. Two files with the same number run in an
// order nobody chose, so a clash is caught here before it reaches the live database.
const files = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort();

describe("migrations", () => {
  it("are named NNNN_words.sql", () => {
    for (const f of files) expect(f).toMatch(/^\d{4}_[a-z0-9_]+\.sql$/);
  });

  // 0014 to 0020 were used on a branch that was renumbered when it merged, after 0021 to 0025 had
  // already run on the live database. They stay unused so no live migration changes its number.
  const RETIRED = [14, 15, 16, 17, 18, 19, 20];

  it("each number is used once, with no gaps but the retired ones", () => {
    const numbers = files.map((f) => Number(f.slice(0, 4)));
    expect(new Set(numbers).size).toBe(numbers.length);
    const expected = Array.from({ length: numbers.length + RETIRED.length }, (_, i) => i + 1).filter((n) => !RETIRED.includes(n));
    expect(numbers).toEqual(expected);
  });

  it("contain no em dashes (project rule 8)", () => {
    for (const f of files) expect(readFileSync(`supabase/migrations/${f}`, "utf8").includes("—"), f).toBe(false);
  });
});
