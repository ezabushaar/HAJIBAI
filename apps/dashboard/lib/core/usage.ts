// Minutes used against the included allowance. Pure: the database rows are passed in.
// The numbers themselves are worked out in the database (migration 0022); this only presents them.

export type UsageState = "ok" | "warning" | "over" | "no_cap";
export type AtLimit = "limited" | "continue";

// One row from org_usage(), usage_check() or admin_usage_rows(). bigint arrives as a string.
export type UsageRow = {
  period_start: string;
  period_end: string;
  used_seconds: number | string | null;
  unfinished_calls: number | string | null;
  allowance_minutes: number | null;
  allowance_source: "override" | "plan" | "none" | string;
  at_limit: AtLimit | string;
  state: UsageState | string;
};

export type UsageView = {
  periodStart: string;
  periodEnd: string;
  usedMinutes: number; // rounded up from the seconds, as on the overview
  allowanceMinutes: number | null; // null: no cap set
  percent: number | null; // the real share, may be above 100
  bar: number; // 0 to 100, for a progress bar
  minutesLeft: number | null;
  // What the owner sees: plans are sold by the call. One call unit is 3 minutes of the meter
  // (the database counts the larger of calls answered and minutes / 3), so these follow from it.
  usedCalls: number;
  allowanceCalls: number | null;
  unfinished: number;
  source: "override" | "plan" | "none";
  atLimit: AtLimit;
  state: UsageState;
};

const n = (v: number | string | null | undefined) => {
  const x = typeof v === "string" ? Number(v) : (v ?? 0);
  return Number.isFinite(x) ? x : 0;
};
const STATES = new Set<UsageState>(["ok", "warning", "over", "no_cap"]);

export function usageView(row: UsageRow | null | undefined): UsageView | null {
  if (!row) return null;
  const seconds = Math.max(0, n(row.used_seconds));
  const usedMinutes = Math.ceil(seconds / 60);
  const allowance = row.allowance_minutes != null && row.allowance_minutes > 0 ? row.allowance_minutes : null;
  const percent = allowance ? Math.floor((seconds * 100) / (allowance * 60)) : null;
  const state = STATES.has(row.state as UsageState) ? (row.state as UsageState) : "no_cap";
  return {
    periodStart: row.period_start,
    periodEnd: row.period_end,
    usedMinutes,
    allowanceMinutes: allowance,
    percent,
    bar: percent == null ? 0 : Math.min(100, percent),
    minutesLeft: allowance ? Math.max(0, allowance - usedMinutes) : null,
    usedCalls: Math.ceil(seconds / 180),
    allowanceCalls: allowance ? Math.floor(allowance / 3) : null,
    unfinished: Math.max(0, n(row.unfinished_calls)),
    source: row.allowance_source === "override" || row.allowance_source === "plan" ? row.allowance_source : "none",
    atLimit: row.at_limit === "continue" ? "continue" : "limited",
    state: allowance ? state : "no_cap",
  };
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "long" });

// What the owner is told on the dashboard at 80% and at 100%. Nothing below 80% or without a cap.
export function usageNotice(v: UsageView | null): { tone: "warn" | "bad"; text: string } | null {
  if (!v || v.allowanceMinutes == null) return null;
  const renews = `The allowance renews on ${day(v.periodEnd)}.`;
  if (v.state === "warning") {
    return {
      tone: "warn",
      text:
        `Your receptionist has used ${v.usedCalls} of your ${v.allowanceCalls} included calls this period. ` +
        (v.atLimit === "continue"
          ? `Calls keep being answered as usual past the limit. ${renews}`
          : `At the limit, calls are still answered, but the receptionist only says the line is limited and offers to take a message. ${renews}`),
    };
  }
  if (v.state === "over") {
    return {
      tone: "bad",
      text:
        `Your receptionist has used all ${v.allowanceCalls} included calls this period (${v.usedCalls} used). ` +
        (v.atLimit === "continue"
          ? `Calls are still answered as usual. ${renews}`
          : `Calls are still answered, but the receptionist says the line is limited, offers to take a message and keeps calls short. ${renews} Contact us to raise your allowance.`),
    };
  }
  return null;
}

// Input checks for the staff controls. The database checks again.
export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

// Whole minutes from a form field: empty means none (null), anything else not 1 to 1000000 is NaN.
const minutesOf = (v: unknown): number | null => {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  if (!/^\d{1,7}$/.test(s)) return NaN;
  const m = Number(s);
  return m >= 1 && m <= 1_000_000 ? m : NaN;
};

const noteOf = (v: unknown) => String(v ?? "").trim();

export function checkUsageAction(form: { minutes: unknown; at_limit: unknown; note: unknown; confirm: unknown }): Checked<{
  minutes: number | null;
  atLimit: AtLimit;
  note: string;
}> {
  if (form.confirm !== "yes") return { ok: false, error: "confirm" };
  const note = noteOf(form.note);
  if (note.length < 3 || note.length > 500) return { ok: false, error: "note" };
  const minutes = minutesOf(form.minutes);
  if (Number.isNaN(minutes)) return { ok: false, error: "minutes" };
  if (form.at_limit !== "limited" && form.at_limit !== "continue") return { ok: false, error: "input" };
  return { ok: true, value: { minutes, atLimit: form.at_limit, note } };
}

export const PLANS_WITH_MINUTES = ["lite", "starter", "growth", "pro", "standard", "trial", "pilot"] as const;
export type PlanWithMinutes = (typeof PLANS_WITH_MINUTES)[number];

export function checkPlanMinutesAction(form: { plan: unknown; minutes: unknown; note: unknown; confirm: unknown }): Checked<{
  plan: PlanWithMinutes;
  minutes: number | null;
  note: string;
}> {
  if (form.confirm !== "yes") return { ok: false, error: "confirm" };
  if (!PLANS_WITH_MINUTES.includes(form.plan as PlanWithMinutes)) return { ok: false, error: "input" };
  const note = noteOf(form.note);
  if (note.length < 3 || note.length > 500) return { ok: false, error: "note" };
  const minutes = minutesOf(form.minutes);
  if (Number.isNaN(minutes)) return { ok: false, error: "minutes" };
  return { ok: true, value: { plan: form.plan as PlanWithMinutes, minutes, note } };
}
