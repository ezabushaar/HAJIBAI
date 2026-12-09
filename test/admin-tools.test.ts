import { describe, expect, it } from "vitest";
import type { AdminOrgRow } from "../apps/dashboard/lib/core/admin.js";
import {
  checkCrmForm,
  checkNoteForm,
  checkSettingsForm,
  disabledFromForm,
  dueState,
  healthFlags,
  healthGroups,
  isLoginDisabled,
  isRealDate,
  orgCsvRows,
  parseActivityFilter,
  parseTags,
  type CrmAccount,
} from "../apps/dashboard/lib/core/admin-tools.js";
import { UUID_RE } from "../apps/dashboard/lib/core/admin.js";

const now = Date.parse("2026-12-09T12:00:00Z");
const day = 86_400_000;
const iso = (offsetDays: number) => new Date(now + offsetDays * day).toISOString();
let n = 0;
const row = (over: Partial<AdminOrgRow> = {}): AdminOrgRow => ({
  organization_id: `00000000-0000-0000-0000-${String(++n).padStart(12, "0")}`,
  name: `Org ${n}`,
  slug: `org-${n}`,
  org_status: "active",
  business_type: "other",
  created_at: iso(-30),
  plan: "trial",
  billing_status: "none",
  trial_ends_at: iso(10),
  trial_call_limit: 50,
  stripe_subscription_id: null,
  cancel_at_period_end: false,
  current_period_end: null,
  calls_total: 3,
  calls_period: 3,
  seconds_period: 120,
  last_call_at: iso(-1),
  e164: "+13175550100",
  published: true,
  ...over,
});
const keys = (r: AdminOrgRow) => healthFlags(r, now).map((f) => f.key);

describe("health flags", () => {
  it("a healthy live trial has no flag", () => {
    expect(keys(row())).toEqual([]);
  });

  it("a suspended organization shows only that", () => {
    expect(keys(row({ org_status: "disabled", billing_status: "past_due", published: false }))).toEqual(["suspended"]);
  });

  it("flags payment problems from Stripe", () => {
    expect(keys(row({ plan: "standard", billing_status: "past_due" }))).toEqual(["payment_problem"]);
    expect(keys(row({ plan: "standard", billing_status: "unpaid" }))).toContain("payment_problem");
  });

  it("flags a trial that ran out of days or calls", () => {
    expect(keys(row({ trial_ends_at: iso(-1) }))).toEqual(["trial_ended"]);
    const used = healthFlags(row({ calls_total: 50 }), now)[0]!;
    expect(used.key).toBe("trial_ended");
    expect(used.detail).toMatch(/All 50 trial calls used/);
  });

  it("flags a trial ending within 3 days or 5 calls", () => {
    expect(keys(row({ trial_ends_at: iso(2) }))).toEqual(["trial_ending"]);
    expect(keys(row({ calls_total: 46 }))).toEqual(["trial_ending"]);
    expect(keys(row({ trial_ends_at: iso(5), calls_total: 10 }))).toEqual([]);
  });

  it("does not treat a paying organization as a trial", () => {
    expect(keys(row({ billing_status: "active", trial_ends_at: iso(-40) }))).toEqual([]);
  });

  it("flags a scheduled cancellation", () => {
    const f = healthFlags(row({ billing_status: "active", cancel_at_period_end: true, current_period_end: "2026-12-20T00:00:00Z" }), now);
    expect(f.map((x) => x.key)).toEqual(["cancelling"]);
    expect(f[0]!.detail).toBe("Ends 2026-12-20.");
  });

  it("flags an organization still not live after 3 days, but not a brand new one", () => {
    expect(keys(row({ e164: null, published: false, created_at: iso(-5) }))).toEqual(["not_live"]);
    expect(healthFlags(row({ e164: null, created_at: iso(-5) }), now)[0]!.detail).toBe("No phone number yet.");
    expect(keys(row({ e164: null, published: false, created_at: iso(-1) }))).toEqual([]);
  });

  it("flags a live line with no call in 14 days, and one that never had a call", () => {
    expect(keys(row({ last_call_at: iso(-20), plan: "pilot" }))).toEqual(["quiet"]);
    expect(healthFlags(row({ last_call_at: null, calls_total: 0, plan: "pilot" }), now)[0]!.detail).toBe("No call ever.");
    expect(keys(row({ last_call_at: iso(-13), plan: "pilot" }))).toEqual([]);
    // Live for less than 14 days: too early to call it quiet.
    expect(keys(row({ last_call_at: null, calls_total: 0, created_at: iso(-10), plan: "pilot" }))).toEqual([]);
  });

  it("pilot organizations skip the billing checks", () => {
    expect(keys(row({ plan: "pilot", trial_ends_at: iso(-50) }))).toEqual([]);
  });

  it("groups organizations by flag, most urgent first", () => {
    const a = row({ trial_ends_at: iso(-1) });
    const b = row({ plan: "standard", billing_status: "past_due" });
    const c = row();
    const g = healthGroups([a, b, c], now);
    expect(g.map((x) => x.key)).toEqual(["payment_problem", "trial_ended"]);
    expect(g[1]!.items.map((i) => i.row.name)).toEqual([a.name]);
  });
});

describe("CRM input", () => {
  it("tidies tags", () => {
    expect(parseTags(" Big client, referral ,big CLIENT,, ")).toEqual(["big client", "referral"]);
  });

  it("accepts a full card and an empty one", () => {
    expect(checkCrmForm({ stage: "onboarding", owner_email: " Sam@Example.com ", next_follow_up: "2026-12-10", tags: "vip", contact_name: "Ali", contact_phone: "317", source: "Referral" }))
      .toEqual({ ok: true, value: { stage: "onboarding", ownerEmail: "sam@example.com", followUp: "2026-12-10", tags: ["vip"], contactName: "Ali", contactPhone: "317", source: "Referral" } });
    expect(checkCrmForm({ stage: "lead" })).toMatchObject({ ok: true, value: { ownerEmail: null, followUp: null, tags: [] } });
  });

  it("refuses bad input with a code", () => {
    expect(checkCrmForm({ stage: "won" })).toEqual({ ok: false, error: "stage" });
    expect(checkCrmForm({ stage: "lead", owner_email: "sam" })).toEqual({ ok: false, error: "owner" });
    expect(checkCrmForm({ stage: "lead", next_follow_up: "2026-02-31" })).toEqual({ ok: false, error: "date" });
    expect(checkCrmForm({ stage: "lead", tags: Array.from({ length: 11 }, (_, i) => `t${i}`).join(",") })).toEqual({ ok: false, error: "tags" });
    expect(checkCrmForm({ stage: "lead", tags: "x".repeat(31) })).toEqual({ ok: false, error: "tags" });
    expect(checkCrmForm({ stage: "lead", source: "x".repeat(121) })).toEqual({ ok: false, error: "too_long" });
  });

  it("checks notes and tasks", () => {
    expect(checkNoteForm({ kind: "task", body: " Call back ", due_on: "2026-12-12" })).toEqual({ ok: true, value: { kind: "task", body: "Call back", due: "2026-12-12" } });
    expect(checkNoteForm({ kind: "call", body: "Spoke" })).toEqual({ ok: true, value: { kind: "call", body: "Spoke", due: null } });
    expect(checkNoteForm({ kind: "call", body: "Spoke", due_on: "2026-12-12" })).toEqual({ ok: false, error: "due_not_task" });
    expect(checkNoteForm({ kind: "note", body: "  " })).toEqual({ ok: false, error: "body" });
    expect(checkNoteForm({ kind: "sms", body: "x" })).toEqual({ ok: false, error: "input" });
  });

  it("knows real dates", () => {
    expect(isRealDate("2028-02-29")).toBe(true);
    expect(isRealDate("2026-02-29")).toBe(false);
    expect(isRealDate("2026-1-1")).toBe(false);
  });

  it("says when a date is due, in UTC days", () => {
    expect(dueState(null, now)).toBe("none");
    expect(dueState("2026-12-08", now)).toBe("overdue");
    expect(dueState("2026-12-09", now)).toBe("today");
    expect(dueState("2026-12-16", now)).toBe("soon");
    expect(dueState("2026-12-17", now)).toBe("later");
  });
});

describe("settings, features, users, activity", () => {
  const good = { confirm: "yes", note: "new pricing", trial_days: "7", trial_calls: "30", signups_open: "on", announcement: "  Maintenance   tonight ", announcement_tone: "warning" };

  it("checks the settings form", () => {
    expect(checkSettingsForm(good)).toEqual({
      ok: true,
      value: { trialDays: 7, trialCalls: 30, signupsOpen: true, announcement: "Maintenance tonight", tone: "warning", note: "new pricing" },
    });
    expect(checkSettingsForm({ ...good, signups_open: undefined, announcement_tone: "loud" })).toMatchObject({ ok: true, value: { signupsOpen: false, tone: "info" } });
    expect(checkSettingsForm({ ...good, confirm: undefined })).toEqual({ ok: false, error: "confirm" });
    expect(checkSettingsForm({ ...good, note: "x" })).toEqual({ ok: false, error: "note" });
    expect(checkSettingsForm({ ...good, trial_days: "0" })).toEqual({ ok: false, error: "trial_days" });
    expect(checkSettingsForm({ ...good, trial_days: "7.5" })).toEqual({ ok: false, error: "trial_days" });
    expect(checkSettingsForm({ ...good, trial_calls: "10001" })).toEqual({ ok: false, error: "trial_calls" });
    expect(checkSettingsForm({ ...good, announcement: "x".repeat(301) })).toEqual({ ok: false, error: "announcement" });
  });

  it("turns ticked features into the list of features turned off", () => {
    expect(disabledFromForm(["webhook", "csv_export", "website_import", "number_purchase", "outbound", "outbound_ai"])).toEqual([]);
    expect(disabledFromForm(["webhook", "bogus"])).toEqual(["website_import", "csv_export", "number_purchase", "outbound", "outbound_ai"]);
  });

  it("knows a disabled login", () => {
    expect(isLoginDisabled(null, now)).toBe(false);
    expect(isLoginDisabled(iso(1000), now)).toBe(true);
    expect(isLoginDisabled(iso(-1), now)).toBe(false);
  });

  it("reads the activity filter safely", () => {
    expect(parseActivityFilter({}, UUID_RE)).toEqual({ who: "all", org: null, page: 1 });
    expect(parseActivityFilter({ who: "staff", org: "00000000-0000-0000-0000-000000000001", page: "3" }, UUID_RE))
      .toEqual({ who: "staff", org: "00000000-0000-0000-0000-000000000001", page: 3 });
    expect(parseActivityFilter({ who: "x", org: "'; drop", page: "-1" }, UUID_RE)).toEqual({ who: "all", org: null, page: 1 });
  });

  it("builds the CSV rows with CRM and health", () => {
    const r = row({ trial_ends_at: iso(-1) });
    const crm = new Map<string, CrmAccount>([[r.organization_id, {
      organization_id: r.organization_id, stage: "at_risk", owner_email: "sam@example.com", next_follow_up: "2026-12-10",
      tags: ["vip"], contact_name: "Ali", contact_phone: "317", source: "Referral", updated_at: iso(0),
    }]]);
    const [line] = orgCsvRows([r], crm, new Map([[r.organization_id, ["owner@example.com"]]]), now);
    expect(line).toContain("ended");
    expect(line).toContain("At risk");
    expect(line).toContainEqual(["Trial ended, not paying"]);
    expect(line).toContainEqual(["owner@example.com"]);
    const [bare] = orgCsvRows([row()], new Map(), new Map(), now);
    expect(bare).toContain("");
  });
});
