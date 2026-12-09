import { describe, expect, it } from "vitest";
import {
  busiestHour,
  callFilterHref,
  contactTags,
  dayStart,
  groupQuestions,
  pageCount,
  pageRange,
  parseCallFilter,
  parseIds,
  parsePage,
  searchTerm,
  weekCompare,
} from "../apps/dashboard/lib/core/lists.js";

const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";

describe("paging", () => {
  it("reads a page number and keeps it in bounds", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("3")).toBe(3);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-2")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("2.5")).toBe(1);
    expect(parsePage("99999")).toBe(200);
  });

  it("turns a page into an inclusive row range", () => {
    expect(pageRange(1, 50)).toEqual([0, 49]);
    expect(pageRange(3, 50)).toEqual([100, 149]);
  });

  it("counts pages, with at least one", () => {
    expect(pageCount(0, 50)).toBe(1);
    expect(pageCount(50, 50)).toBe(1);
    expect(pageCount(51, 50)).toBe(2);
    expect(pageCount(null, 50)).toBe(1);
  });
});

describe("call filters", () => {
  it("keeps only valid values", () => {
    expect(parseCallFilter({ from: "2026-12-01", to: "2026-12-31", tag: "urgent", ended: "caller_hung_up", caller: "(317) 555-0100", page: "2" })).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      tag: "urgent",
      ended: "caller_hung_up",
      caller: "3175550100",
      page: 2,
    });
    expect(parseCallFilter({ from: "2026-02-30", tag: "vip", ended: "x", caller: "12" })).toEqual({
      from: null,
      to: null,
      tag: null,
      ended: null,
      caller: null,
      page: 1,
    });
  });

  it("swaps a range given backwards", () => {
    const f = parseCallFilter({ from: "2026-12-31", to: "2026-12-01" });
    expect([f.from, f.to]).toEqual(["2026-12-01", "2026-12-31"]);
  });

  it("builds links that keep the other filters", () => {
    const f = parseCallFilter({ tag: "urgent", page: "3" });
    expect(callFilterHref(f, { page: 4 })).toBe("/dashboard/calls?tag=urgent&page=4");
    expect(callFilterHref(f, { page: 1 })).toBe("/dashboard/calls?tag=urgent");
    expect(callFilterHref(f, { id: A })).toBe(`/dashboard/calls?tag=urgent&page=3&id=${A}`);
    expect(callFilterHref(parseCallFilter({}), {})).toBe("/dashboard/calls");
  });
});

describe("dayStart", () => {
  it("finds midnight in the business's time zone", () => {
    expect(dayStart("2026-12-09", "UTC")).toBe("2026-12-09T00:00:00.000Z");
    expect(dayStart("2026-12-09", "America/Indiana/Indianapolis")).toBe("2026-12-09T05:00:00.000Z");
    expect(dayStart("2026-07-09", "America/Indiana/Indianapolis")).toBe("2026-07-09T04:00:00.000Z");
    expect(dayStart("2026-12-09", "Asia/Riyadh")).toBe("2026-12-08T21:00:00.000Z");
  });

  it("falls back to UTC for an unknown zone", () => {
    expect(dayStart("2026-12-09", "Not/AZone")).toBe("2026-12-09T00:00:00.000Z");
  });
});

describe("searchTerm", () => {
  it("strips characters that would change the query", () => {
    expect(searchTerm("  plumbing, (cheap)%  ")).toBe("plumbing cheap");
    expect(searchTerm("a")).toBe("");
    expect(searchTerm(undefined)).toBe("");
    expect(searchTerm("x".repeat(100))).toHaveLength(60);
    expect(searchTerm("موعد")).toBe("موعد");
  });
});

describe("parseIds", () => {
  it("keeps unique ids and drops anything else", () => {
    expect(parseIds([A, "nope", A, B, 5])).toEqual([A, B]);
  });

  it("stops at 100", () => {
    const many = Array.from({ length: 150 }, (_, i) => `aaaaaaaa-0000-0000-0000-${String(i).padStart(12, "0")}`);
    expect(parseIds(many)).toHaveLength(100);
  });
});

describe("weekCompare", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  const day = 86_400_000;
  const at = (daysAgo: number) => ({ started_at: new Date(now - daysAgo * day).toISOString() });

  it("counts this week and last week", () => {
    const rows = [at(1), at(2), at(3), at(8), at(20)];
    expect(weekCompare(rows, now)).toEqual({ thisWeek: 3, lastWeek: 1, change: 200 });
  });

  it("has no change figure when last week was empty", () => {
    expect(weekCompare([at(1)], now)).toEqual({ thisWeek: 1, lastWeek: 0, change: null });
  });
});

describe("busiestHour", () => {
  it("finds the hour with the most calls in the business's zone", () => {
    const rows = ["2026-12-01T14:10:00Z", "2026-12-02T14:50:00Z", "2026-12-02T09:00:00Z"].map((started_at) => ({ started_at }));
    expect(busiestHour(rows, "UTC")).toEqual({ hour: 14, count: 2, label: "2 PM" });
    expect(busiestHour(rows, "America/Indiana/Indianapolis")).toEqual({ hour: 9, count: 2, label: "9 AM" });
  });

  it("is null with no calls", () => {
    expect(busiestHour([], "UTC")).toBeNull();
  });
});

describe("groupQuestions", () => {
  it("groups the same question asked in different words and adds up the counts", () => {
    const groups = groupQuestions([
      { id: "1", question: "Do you open on Sundays?", times: 3 },
      { id: "2", question: "Are you open Sunday", times: 5 },
      { id: "3", question: "How much is a haircut?", times: 2 },
      { id: "4", question: "open sundays?", times: 1 },
    ]);
    expect(groups.map((g) => [g.lead.id, g.members.map((m) => m.id), g.total])).toEqual([
      ["2", ["2", "1", "4"], 9],
      ["3", ["3"], 2],
    ]);
  });

  it("keeps questions in other scripts apart unless they match", () => {
    const groups = groupQuestions([
      { id: "1", question: "متى تفتحون؟", times: 1 },
      { id: "2", question: "متى تفتحون", times: 1 },
      { id: "3", question: "Where are you?", times: 1 },
    ]);
    expect(groups.map((g) => g.members.length)).toEqual([2, 1]);
  });
});

describe("contactTags", () => {
  it("lower-cases, drops repeats and stops at ten", () => {
    expect(contactTags(" VIP, wholesale ,vip,, ")).toEqual(["vip", "wholesale"]);
    expect(contactTags("x".repeat(31))).toEqual([]);
    expect(contactTags(Array.from({ length: 12 }, (_, i) => `t${i}`).join(","))).toHaveLength(10);
  });
});
