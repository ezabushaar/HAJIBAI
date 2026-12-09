// Rules for the admin tools: CRM, health flags, feature switches, settings and the activity feed.
// Pure: everything is passed in. Nothing here invents a value.

import { num, segmentOf, subscriptionInForce, type AdminOrgRow, type Checked, type Segment } from "./admin";
import { trialStatus } from "./billing";

const DAY = 86_400_000;
const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
const str = (v: unknown) => String(one(v) ?? "").trim();

// ---- CRM ---------------------------------------------------------------------------------------

export type Stage = "lead" | "onboarding" | "active" | "at_risk" | "lost";
export const STAGES: Array<[Stage, string]> = [
  ["lead", "Lead"],
  ["onboarding", "Onboarding"],
  ["active", "Active"],
  ["at_risk", "At risk"],
  ["lost", "Lost"],
];
export const stageLabel = (s: string | null | undefined) => STAGES.find(([k]) => k === s)?.[1] ?? "Not set";

export type CrmAccount = {
  organization_id: string;
  stage: Stage;
  owner_email: string | null;
  next_follow_up: string | null; // YYYY-MM-DD
  tags: string[];
  contact_name: string;
  contact_phone: string;
  source: string;
  updated_at: string;
};

export type NoteKind = "note" | "call" | "email" | "meeting" | "task";
export const NOTE_KINDS: Array<[NoteKind, string]> = [
  ["note", "Note"],
  ["call", "Call"],
  ["email", "Email"],
  ["meeting", "Meeting"],
  ["task", "Task"],
];

export type CrmNote = {
  id: number;
  organization_id: string;
  author_email: string;
  kind: NoteKind;
  body: string;
  due_on: string | null;
  done_at: string | null;
  created_at: string;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export function isRealDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// "Big client, referral , Big Client" -> ["big client", "referral"]
export function parseTags(raw: string): string[] {
  return [...new Set(raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean))].sort();
}

export type CrmInput = {
  stage: Stage;
  ownerEmail: string | null;
  followUp: string | null;
  tags: string[];
  contactName: string;
  contactPhone: string;
  source: string;
};

export function checkCrmForm(form: Record<string, unknown>): Checked<CrmInput> {
  const stage = str(form.stage);
  if (!STAGES.some(([s]) => s === stage)) return { ok: false, error: "stage" };
  const owner = str(form.owner_email).toLowerCase();
  if (owner && (owner.length > 254 || !EMAIL.test(owner))) return { ok: false, error: "owner" };
  const followUp = str(form.next_follow_up);
  if (followUp && !isRealDate(followUp)) return { ok: false, error: "date" };
  const tags = parseTags(str(form.tags));
  if (tags.length > 10 || tags.some((t) => t.length > 30)) return { ok: false, error: "tags" };
  const contactName = str(form.contact_name);
  const contactPhone = str(form.contact_phone);
  const source = str(form.source);
  if (contactName.length > 120 || contactPhone.length > 40 || source.length > 120) return { ok: false, error: "too_long" };
  return {
    ok: true,
    value: { stage: stage as Stage, ownerEmail: owner || null, followUp: followUp || null, tags, contactName, contactPhone, source },
  };
}

export function checkNoteForm(form: Record<string, unknown>): Checked<{ kind: NoteKind; body: string; due: string | null }> {
  const kind = str(form.kind);
  if (!NOTE_KINDS.some(([k]) => k === kind)) return { ok: false, error: "input" };
  const body = str(form.body);
  if (body.length < 1 || body.length > 4000) return { ok: false, error: "body" };
  const due = str(form.due_on);
  if (due && kind !== "task") return { ok: false, error: "due_not_task" };
  if (due && !isRealDate(due)) return { ok: false, error: "date" };
  return { ok: true, value: { kind: kind as NoteKind, body, due: due || null } };
}

// Today's date in UTC, as YYYY-MM-DD, so "due today" means the same thing on every server.
export const utcDay = (now: number = Date.now()) => new Date(now).toISOString().slice(0, 10);

export type Due = "overdue" | "today" | "soon" | "later" | "none";
// soon: within the next 7 days.
export function dueState(date: string | null | undefined, now: number = Date.now()): Due {
  if (!date) return "none";
  const today = utcDay(now);
  if (date < today) return "overdue";
  if (date === today) return "today";
  return date <= utcDay(now + 7 * DAY) ? "soon" : "later";
}

// ---- Health ------------------------------------------------------------------------------------

export type HealthKey = "suspended" | "payment_problem" | "trial_ended" | "trial_ending" | "cancelling" | "not_live" | "quiet";
export type HealthFlag = { key: HealthKey; label: string; tone: "danger" | "warning"; detail: string };

export const HEALTH_LABELS: Record<HealthKey, string> = {
  suspended: "Suspended",
  payment_problem: "Payment problem",
  trial_ended: "Trial ended, not paying",
  trial_ending: "Trial ending soon",
  cancelling: "Cancels at period end",
  not_live: "Not live yet",
  quiet: "No calls lately",
};

// Thresholds. Named so the page can say what each flag means.
export const HEALTH_RULES = {
  trialEndingDays: 3, // trial ends within this many days
  trialEndingCalls: 5, // or has this many calls or fewer left
  notLiveAfterDays: 3, // signed up this long ago and still not answering
  quietDays: 14, // live, but no call in this many days
};

const PAYMENT_PROBLEM = new Set(["past_due", "unpaid", "incomplete", "incomplete_expired"]);

// Why an organization may need a person to look at it. Most urgent first. Pilot organizations
// skip the billing checks; suspended organizations show only "Suspended".
export function healthFlags(row: AdminOrgRow, now: number = Date.now()): HealthFlag[] {
  if (row.org_status !== "active") {
    return [{ key: "suspended", label: HEALTH_LABELS.suspended, tone: "danger", detail: "Calls get the neutral fallback greeting." }];
  }
  const out: HealthFlag[] = [];
  const seg: Segment = segmentOf(row, now);
  if (row.billing_status && PAYMENT_PROBLEM.has(row.billing_status)) {
    out.push({ key: "payment_problem", label: HEALTH_LABELS.payment_problem, tone: "danger", detail: `Stripe status: ${row.billing_status.replaceAll("_", " ")}.` });
  }
  if (row.plan === "trial" && !subscriptionInForce(row.billing_status)) {
    const t = trialStatus(
      { plan: "trial", status: row.billing_status ?? "none", trial_ends_at: row.trial_ends_at, trial_call_limit: row.trial_call_limit },
      num(row.calls_total),
      now,
    );
    if (seg === "ended") {
      out.push({
        key: "trial_ended",
        label: HEALTH_LABELS.trial_ended,
        tone: "danger",
        detail: t.callsLeft === 0 && t.daysLeft > 0 ? `All ${t.callLimit} trial calls used.` : "The trial date has passed.",
      });
    } else if (t.daysLeft <= HEALTH_RULES.trialEndingDays || t.callsLeft <= HEALTH_RULES.trialEndingCalls) {
      out.push({
        key: "trial_ending",
        label: HEALTH_LABELS.trial_ending,
        tone: "warning",
        detail: `${t.daysLeft} ${t.daysLeft === 1 ? "day" : "days"} and ${t.callsLeft} ${t.callsLeft === 1 ? "call" : "calls"} left.`,
      });
    }
  }
  if (row.cancel_at_period_end && subscriptionInForce(row.billing_status)) {
    out.push({
      key: "cancelling",
      label: HEALTH_LABELS.cancelling,
      tone: "warning",
      detail: row.current_period_end ? `Ends ${row.current_period_end.slice(0, 10)}.` : "Cancellation is scheduled.",
    });
  }
  const live = !!row.published && !!row.e164;
  const ageDays = (now - Date.parse(row.created_at)) / DAY;
  if (!live && seg !== "ended" && ageDays >= HEALTH_RULES.notLiveAfterDays) {
    out.push({
      key: "not_live",
      label: HEALTH_LABELS.not_live,
      tone: "warning",
      detail: !row.e164 && !row.published ? "No number and greeting not approved." : !row.e164 ? "No phone number yet." : "Greeting not approved yet.",
    });
  }
  if (live && seg !== "ended") {
    const last = row.last_call_at ? Date.parse(row.last_call_at) : NaN;
    const since = Number.isFinite(last) ? (now - last) / DAY : Infinity;
    const liveFor = ageDays;
    if (since >= HEALTH_RULES.quietDays && liveFor >= HEALTH_RULES.quietDays) {
      out.push({
        key: "quiet",
        label: HEALTH_LABELS.quiet,
        tone: "warning",
        detail: Number.isFinite(last) ? `Last call ${Math.floor(since)} days ago.` : "No call ever.",
      });
    }
  }
  return out;
}

export const HEALTH_ORDER: HealthKey[] = ["suspended", "payment_problem", "trial_ended", "trial_ending", "cancelling", "not_live", "quiet"];

// Organizations grouped by their flags, each group in HEALTH_ORDER. An organization appears once
// per flag it has.
export function healthGroups(rows: AdminOrgRow[], now: number = Date.now()) {
  const groups = new Map<HealthKey, Array<{ row: AdminOrgRow; flag: HealthFlag }>>();
  for (const row of rows) for (const flag of healthFlags(row, now)) {
    const list = groups.get(flag.key) ?? [];
    list.push({ row, flag });
    groups.set(flag.key, list);
  }
  return HEALTH_ORDER.filter((k) => groups.has(k)).map((k) => ({ key: k, label: HEALTH_LABELS[k], items: groups.get(k)! }));
}

// ---- Feature switches ---------------------------------------------------------------------------

export type Feature = "website_import" | "webhook" | "csv_export" | "number_purchase" | "outbound" | "outbound_ai";
export const FEATURES: Array<[Feature, string, string]> = [
  ["website_import", "Read website", "The receptionist learns from the customer's website."],
  ["webhook", "Webhook", "Each call is sent to Zapier, Make or the customer's own address. Turning it off clears the saved address."],
  ["csv_export", "CSV export", "The customer downloads calls and messages as spreadsheets."],
  ["number_purchase", "Choose a number", "The customer picks and connects a phone number by themselves."],
  ["outbound", "Outbound calls", "The team calls out from the dashboard with the business number. Turning it off also stops the receptionist's calls."],
  ["outbound_ai", "Have Hajib call", "The receptionist calls back people who called before or were marked OK for AI calls."],
];

// The form sends a checkbox per feature that is ON. Everything not ticked is turned off.
export function disabledFromForm(on: string[]): Feature[] {
  const set = new Set(on);
  return FEATURES.map(([f]) => f).filter((f) => !set.has(f));
}

// ---- Platform settings ---------------------------------------------------------------------------

export type PlatformSettings = {
  default_trial_days: number;
  default_trial_calls: number;
  signups_open: boolean;
  announcement: string;
  announcement_tone: "info" | "warning";
  updated_at: string;
};

export function checkSettingsForm(
  form: Record<string, unknown>,
): Checked<{ trialDays: number; trialCalls: number; signupsOpen: boolean; announcement: string; tone: "info" | "warning"; note: string }> {
  if (str(form.confirm) !== "yes") return { ok: false, error: "confirm" };
  const note = str(form.note);
  if (note.length < 3 || note.length > 500) return { ok: false, error: "note" };
  const days = Number(str(form.trial_days));
  const calls = Number(str(form.trial_calls));
  if (!Number.isInteger(days) || days < 1 || days > 90) return { ok: false, error: "trial_days" };
  if (!Number.isInteger(calls) || calls < 1 || calls > 10000) return { ok: false, error: "trial_calls" };
  const announcement = str(form.announcement).replace(/\s+/g, " ");
  if (announcement.length > 300) return { ok: false, error: "announcement" };
  const tone = str(form.announcement_tone) === "warning" ? "warning" : "info";
  return { ok: true, value: { trialDays: days, trialCalls: calls, signupsOpen: str(form.signups_open) === "on", announcement, tone, note } };
}

// ---- Users -----------------------------------------------------------------------------------------

export const isLoginDisabled = (bannedUntil: string | null | undefined, now: number = Date.now()) =>
  !!bannedUntil && Date.parse(bannedUntil) > now;

export type AdminRole = "owner" | "staff" | "support" | "readonly";
export type StaffRole = Exclude<AdminRole, "owner">;

export const STAFF_ROLES: Array<[StaffRole, string, string]> = [
  ["staff", "Staff", "Everything except adding or removing admins"],
  ["support", "Support", "CRM, notes and sign-in help; no account, billing or platform changes"],
  ["readonly", "Read only", "Sees the panel, changes nothing"],
];
export const isStaffRole = (v: unknown): v is StaffRole => STAFF_ROLES.some(([key]) => key === v);
export const roleLabel = (role: AdminRole) => (role === "owner" ? "Owner" : STAFF_ROLES.find(([k]) => k === role)?.[1] ?? role);

// What each role may change. Everyone with a role may look.
//   crm       CRM cards, notes, tasks and notes on users
//   support   disable a login, make a sign-in link
//   account   trial, plan, status and feature switches on an organization
//   settings  platform settings
//   export    CSV downloads
//   admins    add, remove and change staff (owners only)
export type AdminCap = "crm" | "support" | "account" | "settings" | "export" | "admins";
const CAPS: Record<AdminRole, AdminCap[]> = {
  owner: ["crm", "support", "account", "settings", "export", "admins"],
  staff: ["crm", "support", "account", "settings", "export"],
  support: ["crm", "support"],
  readonly: [],
};
export const adminCan = (role: AdminRole, cap: AdminCap) => CAPS[role].includes(cap);

// Rate limits on staff actions, counted from the audit log.
export const RATE_LIMITS = {
  actionsPerMinute: 30,
  exportsPerHour: 10,
} as const;

// ---- Activity feed --------------------------------------------------------------------------------

export type ActivityFilter = { who: "all" | "staff" | "customers"; org: string | null; page: number };
export function parseActivityFilter(params: Record<string, string | string[] | undefined>, uuid: RegExp): ActivityFilter {
  const who = str(params.who);
  const org = str(params.org);
  const page = Number(str(params.page));
  return {
    who: who === "staff" || who === "customers" ? who : "all",
    org: uuid.test(org) ? org : null,
    page: Number.isInteger(page) && page >= 1 && page <= 1000 ? page : 1,
  };
}

export const ACTION_LABELS: Record<string, string> = {
  "organization.created": "Organization created",
  "receptionist.published": "Receptionist went live",
  "receptionist.unpublished": "Receptionist taken offline",
  "billing.subscription_synced": "Subscription updated from Stripe",
  "admin.trial_extended": "Trial extended by staff",
  "admin.plan_changed": "Plan changed by staff",
  "admin.organization_suspended": "Suspended by staff",
  "admin.organization_reactivated": "Reactivated by staff",
  "admin.usage_changed": "Minute cap changed by staff",
  "admin.crm_updated": "CRM card updated",
  "admin.crm_note_added": "CRM note added",
  "admin.crm_task_done": "CRM task done",
  "admin.crm_task_reopened": "CRM task reopened",
  "admin.features_changed": "Features changed by staff",
  "admin.settings_changed": "Platform settings changed",
  "admin.costs_changed": "Cost rates changed",
  "admin.admin_added": "Admin added",
  "admin.admin_removed": "Admin removed",
  "admin.user_disabled": "Login disabled by staff",
  "admin.user_enabled": "Login enabled by staff",
  "admin.recovery_link_created": "Sign-in link made by staff",
  "support.settings_viewed": "Settings viewed by staff (read only)",
};
export const actionLabel = (a: string) => ACTION_LABELS[a] ?? a;

// ---- CSV export -----------------------------------------------------------------------------------

export const ORG_CSV_HEADER = [
  "Organization", "Id", "Created (UTC)", "Status", "Segment", "Plan", "Billing", "Trial ends", "Number", "Live",
  "Calls total", "Calls last 30 days", "Last call", "Health", "Stage", "Sales owner", "Next follow-up", "Tags",
  "Contact", "Contact phone", "Source", "Owner emails",
];

export function orgCsvRows(
  rows: AdminOrgRow[],
  crm: Map<string, CrmAccount>,
  ownerEmails: Map<string, string[]>,
  now: number = Date.now(),
): unknown[][] {
  return rows.map((r) => {
    const c = crm.get(r.organization_id);
    return [
      r.name, r.organization_id, r.created_at, r.org_status === "active" ? "active" : "suspended", segmentOf(r, now),
      r.plan, r.billing_status, r.trial_ends_at, r.e164, r.published ? "yes" : "no",
      num(r.calls_total), num(r.calls_period), r.last_call_at, healthFlags(r, now).map((f) => f.label),
      c ? stageLabel(c.stage) : "", c?.owner_email ?? "", c?.next_follow_up ?? "", c?.tags ?? [],
      c?.contact_name ?? "", c?.contact_phone ?? "", c?.source ?? "", ownerEmails.get(r.organization_id) ?? [],
    ];
  });
}

// ---- Usage and cohorts -----------------------------------------------------------------------------

// Voice cost is only shown when the owner sets a per-minute rate (VOICE_COST_PER_MINUTE_USD), so
// the panel never prints a cost nobody measured.
export function parseRate(raw: string | undefined): number | null {
  if (!raw || !/^\d+(\.\d+)?$/.test(raw.trim())) return null;
  const n = Number(raw);
  return n > 0 && n < 100 ? n : null;
}

export const minutesOf = (seconds: number) => Math.round((seconds / 60) * 10) / 10;
export const costOf = (seconds: number, rate: number | null) => (rate == null ? null : Math.round((seconds / 60) * rate * 100) / 100);

export const USAGE_CSV_HEADER = ["Organization", "Id", "Calls total", "Calls last 30 days", "Minutes last 30 days", "Estimated voice cost last 30 days (USD)", "Last call"];

// Counts only: no caller numbers, names or transcripts.
export function usageCsvRows(rows: AdminOrgRow[], rate: number | null): unknown[][] {
  return [...rows]
    .sort((a, b) => num(b.seconds_period) - num(a.seconds_period))
    .map((r) => {
      const seconds = num(r.seconds_period);
      const cost = costOf(seconds, rate);
      return [r.name, r.organization_id, num(r.calls_total), num(r.calls_period), minutesOf(seconds), cost == null ? "" : cost.toFixed(2), r.last_call_at ?? ""];
    });
}

export type Cohort = { week: string; signups: number; liveNow: number; payingNow: number };

// Monday of the UTC week a moment falls in, as YYYY-MM-DD.
export function weekOf(iso: string): string {
  const d = new Date(iso);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}

// Signups per week, with how many of them are live and paying today. The database keeps the
// current state only, so this says "now" rather than "after N weeks".
export function cohorts(rows: AdminOrgRow[], weeks = 12, now: number = Date.now()): Cohort[] {
  const out: Cohort[] = [];
  const thisWeek = weekOf(new Date(now).toISOString());
  for (let i = weeks - 1; i >= 0; i--) {
    out.push({ week: new Date(Date.parse(`${thisWeek}T00:00:00Z`) - i * 7 * 86_400_000).toISOString().slice(0, 10), signups: 0, liveNow: 0, payingNow: 0 });
  }
  const byWeek = new Map(out.map((c) => [c.week, c]));
  for (const r of rows) {
    const c = byWeek.get(weekOf(r.created_at));
    if (!c) continue;
    c.signups++;
    if (r.published) c.liveNow++;
    if (segmentOf(r, now) === "paying") c.payingNow++;
  }
  return out;
}
