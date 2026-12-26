import { describe, expect, it } from "vitest";
import { containsDigits, matchesPattern, memorableTags } from "../apps/dashboard/lib/core/memorable.js";
import {
  parseCity,
  parseContains,
  parseDepth,
  parsePattern,
  refine,
  SHOW_AT_DEPTH,
  telnyxPlan,
} from "../apps/dashboard/lib/core/number-search.js";
import { searchLocalNumbers, type FetchLike } from "../apps/dashboard/lib/core/twilio.js";
import { searchLocalNumbers as telnyxSearch } from "../apps/dashboard/lib/core/telnyx.js";

const n = (e164: string, locality = "Indianapolis") => ({ e164, display: e164, locality, region: "IN", carrier: "telnyx" as const });

describe("what the number search accepts", () => {
  it("takes a city name, a kind of easy number, digits and a depth", () => {
    expect(parseCity("  Indianapolis ")).toBe("Indianapolis");
    expect(parseCity("Fort  Wayne")).toBe("Fort Wayne");
    expect(parseCity("<script>")).toBeNull();
    expect(parseCity("")).toBeNull();
    expect(parsePattern("repeat")).toBe("repeat");
    expect(parsePattern("vanity")).toBeNull();
    expect(parseContains("7-000")).toBe("7000");
    expect(parseContains("7")).toBeNull();
    expect(parseContains("12345678")).toBeNull();
    expect(parseDepth("1")).toBe(1);
    expect(parseDepth("9")).toBe(0);
    expect(SHOW_AT_DEPTH[0]).toBeLessThan(SHOW_AT_DEPTH[2]);
  });
});

describe("kinds of easy numbers", () => {
  it("names what makes a number easy", () => {
    expect(memorableTags("+13175557000")).toEqual([
      { tag: "repeat", digits: "555" },
      { tag: "repeat", digits: "000" },
      { tag: "ending", digits: "7000" },
    ]);
    expect(memorableTags("+13172001234").map((t) => t.tag)).toEqual(["sequence"]);
    expect(memorableTags("+13179004545").map((t) => t.tag)).toEqual(["pair"]);
    expect(memorableTags("+13175829164")).toEqual([]);
  });

  it("matches each kind", () => {
    expect(matchesPattern("+13174447777", "repeat")).toBe(true);
    expect(matchesPattern("+13175829164", "repeat")).toBe(false);
    expect(matchesPattern("+13176345678", "sequence")).toBe(true);
    expect(matchesPattern("+13175827000", "ending")).toBe(true);
    expect(matchesPattern("+13175821221", "ending")).toBe(true);
    expect(matchesPattern("+13175829164", "ending")).toBe(false);
    expect(containsDigits("+13175827000", "7000")).toBe(true);
    // The area code does not count.
    expect(containsDigits("+13175829164", "317")).toBe(false);
  });
});

describe("Telnyx searches for one request", () => {
  const base = { areaCode: "317", state: "IN", city: "Indianapolis" };

  it("is one search for a plain look, wider when asked for more", () => {
    expect(telnyxPlan({ ...base, depth: 0 })).toEqual([{ areaCode: "317", state: "IN", locality: "Indianapolis", limit: 100 }]);
    expect(telnyxPlan({ ...base, depth: 1 })).toEqual([{ areaCode: "317", state: "IN", locality: "Indianapolis", limit: 500 }]);
    const widest = telnyxPlan({ ...base, depth: 2 });
    expect(widest).toHaveLength(11);
    expect(widest.slice(1).map((q) => q.endsWith)).toEqual([..."0123456789"]);
  });

  it("adds searches that find the rarer kinds", () => {
    expect(telnyxPlan({ ...base, pattern: "ending" }).map((q) => q.endsWith ?? null)).toEqual([null, "00"]);
    expect(telnyxPlan({ ...base, pattern: "repeat" }).slice(1).map((q) => q.contains)).toEqual(["000", "111", "222", "333", "444", "555", "666", "777", "888", "999"]);
    expect(telnyxPlan({ ...base, pattern: "sequence" })).toHaveLength(8);
    expect(telnyxPlan({ ...base, pattern: "sequence", depth: 1 })).toHaveLength(15);
  });

  it("searches the digits asked for", () => {
    expect(telnyxPlan({ ...base, contains: "7000" })[0]).toMatchObject({ contains: "7000", limit: 500 });
  });
});

describe("one list from many searches", () => {
  it("drops repeats, other area codes, other cities and other kinds, easiest first", () => {
    const found = [n("+13175829164"), n("+13175557000"), n("+13175557000"), n("+14635557000"), n("+13174447777", "Carmel"), n("+13172001234")];
    expect(refine(found, { areaCode: "317", state: null, city: "Indianapolis" }).map((x) => x.e164)).toEqual(["+13175557000", "+13172001234", "+13175829164"]);
    expect(refine(found, { areaCode: "317", state: null, pattern: "sequence" }).map((x) => x.e164)).toEqual(["+13172001234"]);
    expect(refine(found, { areaCode: "317", state: null, contains: "7000" }).map((x) => x.e164)).toEqual(["+13175557000"]);
  });
});

describe("carrier filters", () => {
  const fake = (calls: string[]): FetchLike => async (url) => {
    calls.push(url);
    return { ok: true, status: 200, text: async () => JSON.stringify({ data: [], available_phone_numbers: [] }) };
  };

  it("sends the city and digits to Telnyx, at most 500 a search", async () => {
    const calls: string[] = [];
    await telnyxSearch({ apiKey: "k" }, fake(calls), { areaCode: "317", locality: "Indianapolis", contains: "7000", endsWith: "00" }, 900);
    const p = new URL(calls[0]!).searchParams;
    expect(p.get("filter[locality]")).toBe("Indianapolis");
    expect(p.get("filter[phone_number][contains]")).toBe("7000");
    expect(p.get("filter[phone_number][ends_with]")).toBe("00");
    expect(p.get("filter[limit]")).toBe("500");
  });

  it("sends the city and digits to Twilio", async () => {
    const calls: string[] = [];
    await searchLocalNumbers({ accountSid: "AC1", user: "SK1", secret: "s" }, fake(calls), { areaCode: "317", locality: "Indianapolis", contains: "7000" }, 50);
    const p = new URL(calls[0]!).searchParams;
    expect(p.get("InLocality")).toBe("Indianapolis");
    expect(p.get("Contains")).toBe("7000");
    expect(p.get("PageSize")).toBe("50");
  });
});
