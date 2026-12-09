// Numbers and rules for the platform admin panel. Pure: rows are passed in, nothing is fetched.
// Nothing here invents a value: when the data needed for a number is missing, the result says so.

import { HANG_UP_SECONDS } from "./analytics";
import { trialStatus, type Plan } from "./billing";

export { HANG_UP_SECONDS };

// One organization as admin_org_rows() returns it. Counts arrive from Postgres as numbers or
// numeric strings (bigint), so they are read through num().
export type AdminOrgRow = {
  organization_id: string;
  name: string;
  slug: string;
  org_status: string;
  business_type: string;
  created_at: string;
  plan: string | null;
  billing_status: string | null;
  trial_ends_at: string | null;
  trial_call_limit: number | null;
  stripe_subscription_id: string | null;
  cancel_at_period_end: boolean | null;
  current_period_end: string | null;
  calls_total: number | string | null;
  calls_period: number | string | null;
  seconds_period: number | string | null;
  last_call_at: string | null;
  e164: string | null;
  published: boolean | null;
};

export type Segment = "trial" | "paying" | "pilot" | "ended";

export const SEGMENTS: Array<[Segment, string]> = [
  ["trial", "On trial"],
  ["paying", "Paying"],
  ["pilot", "Pilot"],
  ["ended", "Ended"],
];

const IN_FORCE = new Set(["active", "trialing", "past_due"]);

export const num = (v: number | string | null | undefined): number => {
  const n = typeof v === "string" ? Number(v) : (v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export function subscriptionInForce(status: string | null | undefined): boolean {
  return !!status && IN_FORCE.has(status);
}

// Where an organization stands commercially, from its billing row alone (suspension is separate):
//   paying: a Stripe subscription in force (active, trialing or past due), whatever the plan says
//   pilot:  staff-run, exempt from payment
//   trial:  free trial with days and calls left
//   ended:  everything else (trial used up, subscription ended, or no billing row)
export function segmentOf(row: AdminOrgRow, now: number = Date.now()): Segment {
  if (subscriptionInForce(row.billing_status)) return "paying";
  if (row.plan === "pilot") return "pilot";
  if (row.plan === "trial") {
    const t = trialStatus(
      {
        plan: "trial",
        status: row.billing_status ?? "none",
        trial_ends_at: row.trial_ends_at,
        trial_call_limit: row.trial_call_limit,
      },
      num(row.calls_total),
      now,
    );
    if (t.active) return "trial";
  }
  return "ended";
}

export type Conversion = {
  converted: number; // trial organizations that now pay
  finished: number; // trial organizations whose trial is over: converted plus ended
  rate: number | null; // null when no trial has finished yet
};

export type AdminKpis = {
  total: number;
  bySegment: Record<Segment, number>;
  suspended: number;
  conversion: Conversion;
};

// Trial-to-paid counts organizations that signed up on the free trial (plan "trial"; paying does
// not change the plan). Trials still running are left out: they have not decided yet.
export function kpis(rows: AdminOrgRow[], now: number = Date.now()): AdminKpis {
  const bySegment: Record<Segment, number> = { trial: 0, paying: 0, pilot: 0, ended: 0 };
  let suspended = 0;
  let converted = 0;
  let ended = 0;
  for (const r of rows) {
    const seg = segmentOf(r, now);
    bySegment[seg] += 1;
    if (r.org_status !== "active") suspended += 1;
    if (r.plan === "trial") {
      if (seg === "paying") converted += 1;
      else if (seg === "ended") ended += 1;
    }
  }
  const finished = converted + ended;
  return {
    total: rows.length,
    bySegment,
    suspended,
    conversion: { converted, finished, rate: finished ? converted / finished : null },
  };
}

// Search and filters for the organizations table, read from the address bar.
export type OrgFilter = { q: string; segment: Segment | "all"; state: "all" | "active" | "suspended"; live: "all" | "live" | "draft" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseOrgFilter(params: Record<string, string | string[] | undefined>): OrgFilter {
  const segment = one(params.segment);
  const state = one(params.state);
  const live = one(params.live);
  return {
    q: one(params.q).trim().slice(0, 100),
    segment: SEGMENTS.some(([s]) => s === segment) ? (segment as Segment) : "all",
    state: state === "active" || state === "suspended" ? state : "all",
    live: live === "live" || live === "draft" ? live : "all",
  };
}

// Matches the name, the slug, the id, or the phone number (digits only, so "+1 (555)" finds "+1555").
export function filterOrgs(rows: AdminOrgRow[], f: OrgFilter, now: number = Date.now()): AdminOrgRow[] {
  const q = f.q.toLowerCase();
  const digits = q.replace(/\D/g, "");
  return rows.filter((r) => {
    if (f.segment !== "all" && segmentOf(r, now) !== f.segment) return false;
    if (f.state === "active" && r.org_status !== "active") return false;
    if (f.state === "suspended" && r.org_status === "active") return false;
    if (f.live === "live" && !r.published) return false;
    if (f.live === "draft" && r.published) return false;
    if (!q) return true;
    if (r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q) || r.organization_id === q) return true;
    return digits.length >= 3 && !!r.e164 && r.e164.replace(/\D/g, "").includes(digits);
  });
}

// One day from admin_daily().
export type DailyRow = {
  day: string;
  signups: number;
  calls: number;
  answered: number;
  hang_ups: number;
  unfinished: number;
  seconds: number | string;
};

export type DailyTotals = { signups: number; calls: number; answered: number; hangUps: number; unfinished: number; minutes: number };

// Minutes are rounded up from the total seconds, as on the customer overview.
export function dailyTotals(rows: DailyRow[]): DailyTotals {
  let seconds = 0;
  const t = { signups: 0, calls: 0, answered: 0, hangUps: 0, unfinished: 0, minutes: 0 };
  for (const r of rows) {
    t.signups += num(r.signups);
    t.calls += num(r.calls);
    t.answered += num(r.answered);
    t.hangUps += num(r.hang_ups);
    t.unfinished += num(r.unfinished);
    seconds += num(r.seconds);
  }
  t.minutes = Math.ceil(seconds / 60);
  return t;
}

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
export function parseRange(value: string | string[] | undefined): Range {
  const n = Number(one(value));
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 30;
}

// Monthly recurring revenue from real Stripe subscriptions. Only subscriptions that belong to an
// organization on this platform count. Amounts are list prices times quantity, turned into a
// monthly figure; discounts and taxes are not applied. One total per currency, in minor units.
export type SubscriptionForMrr = {
  id: string;
  status: string;
  items: Array<{ quantity: number | null; unit_amount: number | null; currency: string; interval: string; interval_count: number }>;
};

export type Mrr = { byCurrency: Record<string, number>; subscriptions: number; skippedItems: number };

const PER_MONTH: Record<string, number> = { day: 365 / 12, week: 52 / 12, month: 1, year: 1 / 12 };

export function mrr(subs: SubscriptionForMrr[], platformSubscriptionIds: Set<string>): Mrr {
  const byCurrency: Record<string, number> = {};
  let subscriptions = 0;
  let skippedItems = 0;
  for (const s of subs) {
    if (!platformSubscriptionIds.has(s.id)) continue;
    if (s.status !== "active" && s.status !== "past_due") continue;
    subscriptions += 1;
    for (const it of s.items) {
      const factor = PER_MONTH[it.interval];
      if (it.unit_amount == null || factor == null || !(it.interval_count >= 1)) {
        skippedItems += 1; // metered or unknown pricing: no honest monthly number
        continue;
      }
      const cur = it.currency.toUpperCase();
      byCurrency[cur] = (byCurrency[cur] ?? 0) + (it.unit_amount * (it.quantity ?? 1) * factor) / it.interval_count;
    }
  }
  for (const k of Object.keys(byCurrency)) byCurrency[k] = Math.round(byCurrency[k] ?? 0);
  return { byCurrency, subscriptions, skippedItems };
}

export function money(minor: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: minor % 100 === 0 ? 0 : 2 }).format(minor / 100);
}

// Input checks for the staff actions. The database checks again; these give a clear message first.
export type ActionInput =
  | { kind: "extend_trial"; days: number; extraCalls: number }
  | { kind: "set_plan"; plan: Extract<Plan, "pilot" | "trial">; trialDays: number }
  | { kind: "set_status"; status: "active" | "disabled" };

const int = (v: unknown) => {
  const s = String(v ?? "").trim();
  return /^\d{1,4}$/.test(s) ? Number(s) : s === "" ? 0 : NaN;
};

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

export function checkAdminAction(form: {
  kind: unknown;
  days?: unknown;
  extra_calls?: unknown;
  plan?: unknown;
  status?: unknown;
  note: unknown;
  confirm: unknown;
  confirm_name?: unknown;
  org_name: string;
  paying?: boolean;
}): Checked<ActionInput & { note: string }> {
  if (form.confirm !== "yes") return { ok: false, error: "confirm" };
  const note = String(form.note ?? "").trim();
  if (note.length < 3 || note.length > 500) return { ok: false, error: "note" };
  // A paying customer gets a second step on every change: the name is typed out.
  const nameTyped = String(form.confirm_name ?? "").trim() === form.org_name.trim();
  if (form.paying && !nameTyped) return { ok: false, error: "confirm_name_paying" };
  if (form.kind === "extend_trial") {
    const days = int(form.days);
    const extraCalls = int(form.extra_calls);
    if (!Number.isInteger(days) || !Number.isInteger(extraCalls) || days > 90 || extraCalls > 1000 || days + extraCalls === 0) {
      return { ok: false, error: "extend" };
    }
    return { ok: true, value: { kind: "extend_trial", days, extraCalls, note } };
  }
  if (form.kind === "set_plan") {
    if (form.plan !== "pilot" && form.plan !== "trial") return { ok: false, error: "input" };
    const trialDays = form.plan === "trial" ? int(form.days) : 0;
    if (form.plan === "trial" && (!Number.isInteger(trialDays) || trialDays < 1 || trialDays > 90)) return { ok: false, error: "trial_days" };
    return { ok: true, value: { kind: "set_plan", plan: form.plan, trialDays, note } };
  }
  if (form.kind === "set_status") {
    if (form.status !== "active" && form.status !== "disabled") return { ok: false, error: "input" };
    // Suspending stops a business's phone line, so the name is typed out, not just ticked.
    if (form.status === "disabled" && String(form.confirm_name ?? "").trim() !== form.org_name.trim()) {
      return { ok: false, error: "confirm_name" };
    }
    return { ok: true, value: { kind: "set_status", status: form.status, note } };
  }
  return { ok: false, error: "input" };
}

// Postgres error codes from the admin functions, as short codes for the address bar.
export function actionErrorCode(pgCode: string | undefined): string {
  if (pgCode === "P0002") return "not_found";
  if (pgCode === "22023") return "input";
  if (pgCode === "55000") return "state";
  return "failed";
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---- Revenue by month ---------------------------------------------------------------------------
// Paid Stripe invoices, grouped by the month they were paid (UTC). Only invoices of subscriptions
// that belong to an organization here count, and only one currency is charted; the rest are counted
// as left out, never converted.
export type InvoiceForRevenue = { subscription: string | null; paidAt: number | null; amountPaid: number; currency: string };
export type RevenueMonth = { month: string; cents: number; invoices: number };
export type Revenue = { currency: string; months: RevenueMonth[]; otherCurrency: number; notOurs: number };

export const monthKeys = (now: number, months: number): string[] => {
  const d = new Date(now);
  const out: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push(m.toISOString().slice(0, 7));
  }
  return out;
};

export function revenueByMonth(invoices: InvoiceForRevenue[], ours: Set<string>, now: number, months = 12, currency = "usd"): Revenue {
  const keys = monthKeys(now, months);
  const byMonth = new Map(keys.map((k) => [k, { month: k, cents: 0, invoices: 0 }]));
  let otherCurrency = 0;
  let notOurs = 0;
  for (const inv of invoices) {
    if (!inv.paidAt || inv.amountPaid <= 0) continue;
    if (!inv.subscription || !ours.has(inv.subscription)) {
      notOurs += 1;
      continue;
    }
    if (inv.currency.toLowerCase() !== currency) {
      otherCurrency += 1;
      continue;
    }
    const slot = byMonth.get(new Date(inv.paidAt * 1000).toISOString().slice(0, 7));
    if (!slot) continue;
    slot.cents += inv.amountPaid;
    slot.invoices += 1;
  }
  return { currency, months: [...byMonth.values()], otherCurrency, notOurs };
}
