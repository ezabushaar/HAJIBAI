// Staff who can take transferred calls, and the rules that say who is tried for which reason and
// when. Pure, so it is tested without a database.

import { toE164 } from "./phone";

export const FALLBACKS = {
  take_message: "Take a message",
  voicemail: "Let the caller leave a message in their own words",
  none: "Ask them to call back during opening hours",
} as const;
export type Fallback = keyof typeof FALLBACKS;

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();

export type StaffInput = { display_name: string; role_label: string; phone_e164: string; approved: boolean };

/** A person from the form, or null when the name or number is not usable. */
export function staffInput(form: { get(name: string): unknown }): StaffInput | null {
  const display_name = clean(form.get("display_name")).slice(0, 80);
  const role_label = clean(form.get("role_label")).slice(0, 80);
  const phone = toE164(String(form.get("phone") ?? ""));
  if (!display_name || !phone) return null;
  return { display_name, role_label, phone_e164: phone, approved: form.get("approved") === "on" };
}

/** The reason a rule is for, as the receptionist will say it: lower case words, short. */
export function intentOf(raw: unknown): string | null {
  const intent = clean(raw).toLowerCase().replace(/[^a-z0-9 _-]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return intent || null;
}

export type RuleInput = { intent: string; contact_ids: string[]; hours_label: string | null; fallback: Fallback; priority: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A rule from the form. hours "" means any time; otherwise it must be one of the given schedules. */
export function ruleInput(
  form: { get(name: string): unknown; getAll(name: string): unknown[] },
  schedules: string[],
): RuleInput | null {
  const intent = intentOf(form.get("intent"));
  const contact_ids = [...new Set(form.getAll("contact").map(String))].filter((id) => UUID.test(id)).slice(0, 10);
  const hours = clean(form.get("hours"));
  const fallback = String(form.get("fallback") ?? "take_message");
  const priority = Number(form.get("priority") ?? 1);
  if (!intent || !contact_ids.length) return null;
  if (hours && !schedules.includes(hours)) return null;
  if (!(fallback in FALLBACKS)) return null;
  if (!Number.isInteger(priority) || priority < 1 || priority > 99) return null;
  return { intent, contact_ids, hours_label: hours || null, fallback: fallback as Fallback, priority };
}
