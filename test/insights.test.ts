import { describe, expect, it } from "vitest";
import { briefingDue, briefingEmail, callbackScore, healthScore, isOverdue, money, revenueEstimate } from "../apps/dashboard/lib/core/insights.js";

const now = Date.parse("2026-12-09T15:00:00Z");
const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

describe("revenue estimate", () => {
  it("needs both numbers from the owner", () => {
    expect(revenueEstimate(10, 0, 30)).toBeNull();
    expect(revenueEstimate(10, 20000, 0)).toBeNull();
    expect(revenueEstimate(10, 20000, 30)).toBe(60000);
    expect(money(60000)).toBe("$600");
    expect(money(12345678)).toBe("$123,457");
  });
});

describe("callbacks", () => {
  it("scores done within a day and counts overdue", () => {
    const s = callbackScore(
      [
        { created_at: hoursAgo(30), done_at: hoursAgo(25), status: "done" },
        { created_at: hoursAgo(50), done_at: hoursAgo(10), status: "done" },
        { created_at: hoursAgo(30), status: "new" },
        { created_at: hoursAgo(2), status: "new" },
      ],
      now,
    );
    expect(s).toEqual({ counted: 3, fast: 1, overdue: 1, percent: 33 });
    expect(isOverdue({ created_at: hoursAgo(2), status: "seen" }, now)).toBe(false);
    expect(callbackScore([], now).percent).toBeNull();
  });
});

describe("health score", () => {
  it("adds up to 100 when everything is in place and lists fixes otherwise", () => {
    const full = healthScore({ greeting: true, published: true, hours: 5, approvedKnowledge: 12, openGaps: 0, callReasons: 2, about: true, overdue: 0, hangUpShare: 0.1 });
    expect(full.score).toBe(100);
    const empty = healthScore({ greeting: false, published: false, hours: 0, approvedKnowledge: 0, openGaps: 3, callReasons: 0, about: false, overdue: 2, hangUpShare: 0.5 });
    expect(empty.score).toBe(0);
    expect(empty.todo.map((i) => i.fix)).toContain("Answer 3 caller questions");
  });
});

describe("morning briefing", () => {
  it("leads with who is waiting and escapes caller text", () => {
    const m = briefingEmail({
      orgName: "Shawarma House", calls: 4, leads: 2, complaints: 1, orders: 1,
      newMessages: [{ name: "Sara <b>", body: "Call me", urgent: true, overdue: false }],
      estimateCents: 60000, siteUrl: "https://hajib.ai/",
    });
    expect(m.subject).toBe("1 urgent caller is waiting for a call back");
    expect(m.text).toContain("about $600 in leads (estimate)");
    expect(m.html).toContain("Sara &lt;b&gt;");
    expect(m.text).toContain("https://hajib.ai/dashboard/messages");
  });
  it("is the simple digest: caught, orders, urgent, call back, check, empty parts left out", () => {
    const m = briefingEmail({
      orgName: "Shawarma House", calls: 6, leads: 0, complaints: 0, orders: 2,
      newMessages: [
        { name: "Omar", body: "Pipe burst", urgent: true, overdue: false },
        { name: "Lina", body: "Catering quote", urgent: false, overdue: true },
      ],
      estimateCents: null, siteUrl: "https://hajib.ai",
      toCheck: [{ id: "c1", name: "(317) 555-0134", reason: "Could not answer: do you deliver to Carmel?" }],
    });
    const order = ["Caught: 6 calls answered.", "2 orders taken", "urgent caller", "1 caller to call back", "1 call to check"].map((s) => m.text.indexOf(s));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(m.text).toContain("(over a day)");
    expect(m.text).toContain("https://hajib.ai/dashboard/calls?id=c1");
    expect(m.text).not.toContain("estimate");
    const quiet = briefingEmail({ orgName: "A", calls: 3, leads: 0, complaints: 0, orders: 0, newMessages: [], estimateCents: null, siteUrl: "https://hajib.ai", toCheck: [{ id: "c2", name: "x", reason: "Upset caller" }] });
    expect(quiet.subject).toBe("1 call to check");
    expect(quiet.text).not.toContain("orders taken");
  });
  it("is due once a day after 7 in the morning local time", () => {
    const at = new Date("2026-12-09T13:30:00Z"); // 8:30 in Indianapolis
    expect(briefingDue("America/Indiana/Indianapolis", null, at)).toEqual({ due: true, today: "2026-12-09" });
    expect(briefingDue("America/Indiana/Indianapolis", "2026-12-09", at).due).toBe(false);
    expect(briefingDue("America/Indiana/Indianapolis", null, new Date("2026-12-09T10:00:00Z")).due).toBe(false);
    expect(briefingDue("Nope/Zone", null, at).today).toBe("2026-12-09");
  });
});

import { weeklyDue, briefingEmail as be } from "../apps/dashboard/lib/core/insights";
import { describe as d3, expect as e3, it as i3 } from "vitest";
d3("weekly summary", () => {
  i3("is due Monday morning local time, once", () => {
    const mon = new Date("2026-12-28T14:00:00Z"); // Monday 9:00 Indianapolis
    e3(weeklyDue("America/Indiana/Indianapolis", null, mon).due).toBe(true);
    e3(weeklyDue("America/Indiana/Indianapolis", "2026-12-28", mon).due).toBe(false);
    e3(weeklyDue("America/Indiana/Indianapolis", null, new Date("2026-12-29T14:00:00Z")).due).toBe(false);
    e3(weeklyDue("America/Indiana/Indianapolis", null, new Date("2026-12-28T10:00:00Z")).due).toBe(false);
  });
  i3("says last 7 days", () => {
    const m = be({ orgName: "IMCA", calls: 12, leads: 0, complaints: 0, orders: 0, newMessages: [], estimateCents: null, siteUrl: "https://hajib.ai", period: "week" });
    e3(m.subject).toBe("Last 7 days: 12 calls answered");
  });
});
