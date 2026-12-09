import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { costLines, costSummary, monthBounds, orgUsageCost, parseCostForm, readTwilioUsage, type CostRate } from "../apps/dashboard/lib/core/costs.js";
import { asRole, asServer, makeDb } from "./pg.js";

const rec = (category: string, price: string, usage = "1", usageUnit = "minutes") => ({
  category, description: category, count: "1", countUnit: "calls", usage, usageUnit, price, priceUnit: "usd",
});
const rates: CostRate[] = [
  { id: "1", label: "LiveKit voice", provider: "LiveKit", kind: "per_minute", amountUsd: 0.01 },
  { id: "2", label: "Speech model", provider: "OpenAI", kind: "per_call", amountUsd: 0.02 },
  { id: "3", label: "Hosting", provider: "Vercel", kind: "monthly", amountUsd: 20 },
];

describe("cost months", () => {
  it("gives this month so far and a whole earlier month, in UTC", () => {
    const now = Date.parse("2026-03-10T12:00:00Z");
    const m0 = monthBounds(now, 0);
    expect(m0).toMatchObject({ from: "2026-03-01T00:00:00.000Z", to: "2026-04-01T00:00:00.000Z", key: "2026-03", daysIn: 31, daysSoFar: 10, partial: true });
    const m1 = monthBounds(Date.parse("2026-01-05T00:00:00Z"), 1);
    expect(m1).toMatchObject({ from: "2025-12-01T00:00:00.000Z", to: "2026-01-01T00:00:00.000Z", key: "2025-12", daysIn: 31, daysSoFar: 31, partial: false });
  });
});

describe("Twilio usage", () => {
  it("takes the bill from totalprice and never adds the nested categories", () => {
    const u = readTwilioUsage([rec("calls", "4.50"), rec("calls-inbound", "4.50"), rec("phonenumbers", "1.15"), rec("totalprice", "5.65"), rec("sms", "0")]);
    expect(u.totalUsd).toBe(5.65);
    expect(u.items.map((i) => i.category)).toEqual(["calls", "calls-inbound", "phonenumbers"]);
  });
  it("is zero with no records", () => {
    expect(readTwilioUsage([]).totalUsd).toBe(0);
  });
});

describe("cost lines and summary", () => {
  it("marks each line actual, estimate or fixed and spreads a monthly cost over the days so far", () => {
    const lines = costLines({ minutes: 1000, calls: 200, twilioUsd: 30, stripeFeesUsd: 5, rates, partialMonth: { daysSoFar: 15, daysIn: 30 } });
    expect(lines.map((l) => [l.label, l.source, Math.round(l.usd * 100) / 100])).toEqual([
      ["Twilio", "actual", 30],
      ["Stripe fees", "actual", 5],
      ["LiveKit voice", "estimate", 10],
      ["Speech model", "estimate", 4],
      ["Hosting", "fixed", 10],
    ]);
    const s = costSummary(lines, 100, 1000, 200);
    expect(s.total).toBeCloseTo(59);
    expect(s.margin).toBeCloseTo(41);
    expect(s.marginShare).toBeCloseTo(0.41);
    expect(s.perMinute).toBeCloseTo(0.059);
    expect(s.perCall).toBeCloseTo(0.295);
    expect(s.bySource.actual).toBeCloseTo(35);
  });
  it("leaves out a provider that could not be read, and shows no margin without revenue", () => {
    const lines = costLines({ minutes: 0, calls: 0, twilioUsd: null, stripeFeesUsd: null, rates: [], partialMonth: null });
    expect(lines).toEqual([]);
    const s = costSummary(lines, null, 0, 0);
    expect(s).toMatchObject({ total: 0, margin: null, marginShare: null, perMinute: null, perCall: null });
  });
  it("counts a whole monthly cost for a finished month", () => {
    expect(costLines({ minutes: 0, calls: 0, twilioUsd: null, stripeFeesUsd: null, rates: [rates[2]!], partialMonth: null })[0]!.usd).toBe(20);
  });
  it("prices one organization from its own minutes and calls plus its share of Twilio", () => {
    expect(orgUsageCost({ minutes: 100, calls: 10 }, rates, 30, 1000)).toBeCloseTo(1 + 0.2 + 3);
    expect(orgUsageCost({ minutes: 100, calls: 10 }, rates, null, 0)).toBeCloseTo(1.2);
  });
});

describe("cost form", () => {
  it("accepts a clean rate and refuses bad ones", () => {
    expect(parseCostForm({ label: " LiveKit ", provider: "LiveKit", kind: "per_minute", amount: "$0.0125" })).toEqual({ ok: true, value: { label: "LiveKit", provider: "LiveKit", kind: "per_minute", amount: 0.0125 } });
    expect(parseCostForm({ label: "x", kind: "monthly", amount: "1" }).ok).toBe(false);
    expect(parseCostForm({ label: "Hosting", kind: "yearly", amount: "1" }).ok).toBe(false);
    expect(parseCostForm({ label: "Hosting", kind: "monthly", amount: "-1" }).ok).toBe(false);
    expect(parseCostForm({ label: "Hosting", kind: "monthly", amount: "abc" }).ok).toBe(false);
  });
});

const ORG = "00000000-0000-0000-0000-00000000c001";
const OWNER = "00000000-0000-0000-0000-00000000c0a1";
const STAFF = "00000000-0000-0000-0000-00000000c0b1";

describe("platform costs in the database", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await makeDb();
    await db.exec(`
      insert into organizations (id, name, slug) values ('${ORG}', 'A', 'a');
      insert into memberships values ('${ORG}', '${OWNER}', 'owner');
      insert into calls (organization_id, started_at, duration_seconds) values
        ('${ORG}', '2026-03-02T00:00:00Z', 120), ('${ORG}', '2026-03-20T00:00:00Z', 60),
        ('${ORG}', '2026-02-27T00:00:00Z', 600), ('${ORG}', '2026-03-05T00:00:00Z', null);
    `);
  });

  it("the server saves, changes and removes a rate, each with an audit line", async () => {
    await asServer(db, async () => {
      const id = (await db.query<{ id: string }>("select admin_cost_save(null, 'LiveKit voice', 'LiveKit', 'per_minute', 0.01, $1) as id", [STAFF])).rows[0]!.id;
      await db.query("select admin_cost_save($1, 'LiveKit voice', 'LiveKit', 'per_minute', 0.012, $2)", [id, STAFF]);
      const row = (await db.query<{ amount_usd: string }>("select amount_usd from platform_costs where id = $1", [id])).rows[0]!;
      expect(Number(row.amount_usd)).toBe(0.012);
      await db.query("select admin_cost_remove($1, $2)", [id, STAFF]);
      expect((await db.query("select 1 from platform_costs")).rows.length).toBe(0);
      const audits = (await db.query("select 1 from audit_events where action = 'admin.costs_changed'")).rows.length;
      expect(audits).toBe(3);
    });
  });

  it("refuses bad input", async () => {
    const bad = await asServer(db, () => db.query("select admin_cost_save(null, 'Hosting', '', 'yearly', 1, $1)", [STAFF]).then(() => false, () => true));
    expect(bad).toBe(true);
    const negative = await asServer(db, () => db.query("select admin_cost_save(null, 'Hosting', '', 'monthly', -1, $1)", [STAFF]).then(() => false, () => true));
    expect(negative).toBe(true);
  });

  it("counts calls and seconds per organization inside the month only", async () => {
    const rows = await asServer(db, async () => (await db.query<{ calls: number; seconds: string }>("select calls, seconds from admin_usage_between('2026-03-01', '2026-04-01')")).rows);
    expect(rows.map((r) => [r.calls, Number(r.seconds)])).toEqual([[3, 180]]);
  });

  it("customers can neither read the rates nor call the functions", async () => {
    const read = await asRole(db, OWNER, () => db.query("select * from platform_costs").then(() => false, () => true));
    expect(read).toBe(true);
    const save = await asRole(db, OWNER, () => db.query("select admin_cost_save(null, 'Hosting', '', 'monthly', 1, $1)", [OWNER]).then(() => false, () => true));
    expect(save).toBe(true);
    const usage = await asRole(db, OWNER, () => db.query("select * from admin_usage_between('2026-03-01', '2026-04-01')").then(() => false, () => true));
    expect(usage).toBe(true);
  });
});
