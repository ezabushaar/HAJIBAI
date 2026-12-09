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
    expect(m.subject).toBe("1 caller is waiting for a call back");
    expect(m.text).toContain("about $600 in leads (estimate)");
    expect(m.html).toContain("Sara &lt;b&gt;");
    expect(m.text).toContain("https://hajib.ai/dashboard/messages");
  });
  it("is due once a day after 7 in the morning local time", () => {
    const at = new Date("2026-12-09T13:30:00Z"); // 8:30 in Indianapolis
    expect(briefingDue("America/Indiana/Indianapolis", null, at)).toEqual({ due: true, today: "2026-12-09" });
    expect(briefingDue("America/Indiana/Indianapolis", "2026-12-09", at).due).toBe(false);
    expect(briefingDue("America/Indiana/Indianapolis", null, new Date("2026-12-09T10:00:00Z")).due).toBe(false);
    expect(briefingDue("Nope/Zone", null, at).today).toBe("2026-12-09");
  });
});
