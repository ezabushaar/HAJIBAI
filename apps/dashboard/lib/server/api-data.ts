import type { SupabaseClient } from "@supabase/supabase-js";
import { hashApiKey, keyFromHeaders } from "@/lib/core/api-key";
import { adminDb } from "@/lib/server/admin-db";

// Everything the public API and the MCP server can read or do, for one organization. Every query
// is scoped by the organization the API key belongs to; nothing in a request can change that.

export type ApiAuth = { orgId: string; canWrite: boolean; db: SupabaseClient };

export async function authenticate(headers: Headers): Promise<ApiAuth | null> {
  const key = keyFromHeaders(headers);
  if (!key) return null;
  const db = adminDb();
  const { data } = await db
    .from("api_keys")
    .select("id, organization_id, can_write, last_used_at")
    .eq("key_hash", hashApiKey(key))
    .is("revoked_at", null)
    .maybeSingle();
  if (!data) return null;
  // Note the last use, at most once every five minutes per key.
  const last = data.last_used_at ? Date.parse(data.last_used_at as string) : 0;
  if (Date.now() - last > 5 * 60_000) await db.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return { orgId: data.organization_id as string, canWrite: !!data.can_write, db };
}

const clamp = (n: unknown, lo: number, hi: number, d: number) => {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(Math.max(Math.round(v), lo), hi) : d;
};
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CALL_FIELDS = "id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, direction";

export async function business(a: ApiAuth) {
  const [{ data: org }, { data: cfg }, { data: nums }] = await Promise.all([
    a.db.from("organizations").select("id, name, business_type").eq("id", a.orgId).maybeSingle(),
    a.db.from("receptionist_configs").select("timezone, published, languages").eq("organization_id", a.orgId).maybeSingle(),
    a.db.from("phone_numbers").select("e164").eq("organization_id", a.orgId).limit(5),
  ]);
  return {
    id: a.orgId,
    name: org?.name ?? null,
    business_type: org?.business_type ?? null,
    timezone: cfg?.timezone ?? null,
    receptionist_live: !!cfg?.published,
    languages: cfg?.languages ?? [],
    phone_numbers: (nums ?? []).map((n) => n.e164),
  };
}

export async function listCalls(a: ApiAuth, opts: { limit?: unknown; since?: unknown; toCheck?: boolean }) {
  let q = a.db.from("calls").select(CALL_FIELDS).eq("organization_id", a.orgId).order("started_at", { ascending: false }).limit(clamp(opts.limit, 1, 100, 25));
  const since = typeof opts.since === "string" && !Number.isNaN(Date.parse(opts.since)) ? new Date(opts.since).toISOString() : null;
  if (since) q = q.gte("started_at", since);
  if (opts.toCheck) q = q.not("review_reason", "is", null).is("reviewed_at", null);
  const { data, error } = await q;
  if (error) throw new Error("calls_unavailable");
  return data ?? [];
}

export async function getCall(a: ApiAuth, id: unknown) {
  if (typeof id !== "string" || !ID.test(id)) return null;
  const { data } = await a.db.from("calls").select(`${CALL_FIELDS}, transcript`).eq("organization_id", a.orgId).eq("id", id).maybeSingle();
  return data ?? null;
}

export async function listMessages(a: ApiAuth, opts: { status?: unknown; limit?: unknown }) {
  let q = a.db
    .from("messages")
    .select("id, call_id, caller_name, callback_phone, callback_email, body, urgency, status, created_at")
    .eq("organization_id", a.orgId)
    .order("created_at", { ascending: false })
    .limit(clamp(opts.limit, 1, 100, 25));
  if (opts.status === "new" || opts.status === "seen" || opts.status === "done") q = q.eq("status", opts.status);
  else if (opts.status === "open") q = q.neq("status", "done");
  const { data } = await q;
  return data ?? [];
}

// Appointments the receptionist booked, newest first (for Zapier and other tools).
export async function listBookings(a: ApiAuth, opts: { limit?: unknown }) {
  const { data } = await a.db
    .from("bookings")
    .select("id, call_id, service_name, starts_at, ends_at, caller_name, caller_phone, notes, status, created_at")
    .eq("organization_id", a.orgId)
    .order("created_at", { ascending: false })
    .limit(clamp(opts.limit, 1, 100, 25));
  return data ?? [];
}

export async function setMessageStatus(a: ApiAuth, id: unknown, status: unknown) {
  if (!a.canWrite) return { ok: false as const, error: "read_only_key" };
  if (typeof id !== "string" || !ID.test(id)) return { ok: false as const, error: "bad_id" };
  if (status !== "new" && status !== "seen" && status !== "done") return { ok: false as const, error: "bad_status" };
  const { data } = await a.db.from("messages").update({ status }).eq("organization_id", a.orgId).eq("id", id).select("id, status").maybeSingle();
  return data ? { ok: true as const, message: data } : { ok: false as const, error: "not_found" };
}

export async function listContacts(a: ApiAuth, opts: { limit?: unknown; search?: unknown }) {
  let q = a.db
    .from("callers")
    .select("id, e164, name, notes, call_count, last_call_at")
    .eq("organization_id", a.orgId)
    .order("last_call_at", { ascending: false })
    .limit(clamp(opts.limit, 1, 200, 50));
  const s = typeof opts.search === "string" ? opts.search.replace(/[%,()]/g, "").trim().slice(0, 40) : "";
  if (s) q = q.or(`name.ilike.%${s}%,e164.ilike.%${s}%`);
  const { data } = await q;
  return data ?? [];
}

export async function callStats(a: ApiAuth, daysIn: unknown) {
  const days = clamp(daysIn, 1, 90, 7);
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const [{ data: calls }, { count: waiting }] = await Promise.all([
    a.db.from("calls").select("duration_seconds, tags").eq("organization_id", a.orgId).gte("started_at", since).limit(5000),
    a.db.from("messages").select("id", { count: "exact", head: true }).eq("organization_id", a.orgId).neq("status", "done"),
  ]);
  const rows = (calls ?? []) as Array<{ duration_seconds: number | null; tags: string[] | null }>;
  const tag = (t: string) => rows.filter((r) => r.tags?.includes(t)).length;
  const answered = rows.filter((r) => (r.duration_seconds ?? 0) > 0);
  return {
    days,
    calls: rows.length,
    answered: answered.length,
    average_seconds: answered.length ? Math.round(answered.reduce((s, r) => s + (r.duration_seconds ?? 0), 0) / answered.length) : 0,
    new_leads: tag("new_lead"),
    orders: tag("order"),
    urgent: tag("urgent"),
    upset_callers: tag("complaint"),
    messages_waiting: waiting ?? 0,
  };
}

// ---------------------------------------------------------------- setup: read and change the receptionist
// What an AI assistant (Claude, ChatGPT) needs to set a business up by conversation. Every change
// is scoped by the key's organization and needs a key with write access. Nothing here can turn the
// receptionist on, change phone numbers, transfers, billing or who can sign in: those stay in the
// dashboard, where the owner approves them. Changes apply from the next call.

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const readOnly = { ok: false as const, error: "read_only_key", hint: "This key can only read. Create a key with write access in the dashboard: Integrations > API keys." };

export async function getReceptionist(a: ApiAuth) {
  const [cfg, hours, closures, answers, gaps] = await Promise.all([
    a.db.from("receptionist_configs").select("display_name, greeting, after_hours_greeting, languages, published, timezone").eq("organization_id", a.orgId).maybeSingle(),
    a.db.from("hours_windows").select("id, label, weekday, opens, closes").eq("organization_id", a.orgId).order("weekday").limit(100),
    a.db.from("schedule_exceptions").select("id, on_date, closed, opens, closes, note").eq("organization_id", a.orgId).gte("on_date", new Date().toISOString().slice(0, 10)).order("on_date").limit(30),
    a.db.from("knowledge_items").select("id", { count: "exact", head: true }).eq("organization_id", a.orgId).eq("approved", true),
    a.db.from("knowledge_gaps").select("id", { count: "exact", head: true }).eq("organization_id", a.orgId).eq("status", "open"),
  ]);
  const c = cfg.data;
  return {
    name: c?.display_name ?? null,
    live: !!c?.published,
    time_zone: c?.timezone ?? null,
    languages: c?.languages ?? [],
    greeting: c?.greeting ?? "",
    after_hours_greeting: c?.after_hours_greeting ?? "",
    weekly_hours: (hours.data ?? []).map((h) => ({ id: h.id, day: DAYS[h.weekday as number], label: h.label, opens: String(h.opens).slice(0, 5), closes: String(h.closes).slice(0, 5) })),
    upcoming_closures: (closures.data ?? []).map((x) => ({ id: x.id, date: x.on_date, closed: x.closed, opens: x.opens ? String(x.opens).slice(0, 5) : null, closes: x.closes ? String(x.closes).slice(0, 5) : null, note: x.note })),
    approved_answers: answers.count ?? 0,
    unanswered_questions: gaps.count ?? 0,
  };
}

export async function updateGreeting(a: ApiAuth, args: { greeting?: unknown; after_hours_greeting?: unknown }) {
  if (!a.canWrite) return readOnly;
  const { greetingProblem } = await import("@/lib/core/greeting");
  const changes: Record<string, string> = {};
  for (const k of ["greeting", "after_hours_greeting"] as const) {
    if (args[k] === undefined) continue;
    const t = text(args[k], 500);
    const problem = greetingProblem(t);
    if (problem) return { ok: false as const, error: "bad_greeting", field: k, hint: problem };
    changes[k] = t;
  }
  if (!Object.keys(changes).length) return { ok: false as const, error: "nothing_to_change" };
  const { data } = await a.db.from("receptionist_configs").update(changes).eq("organization_id", a.orgId).select("greeting, after_hours_greeting").maybeSingle();
  return data ? { ok: true as const, ...data, note: "Used from the next call." } : { ok: false as const, error: "not_set_up", hint: "Finish setup in the dashboard first." };
}

export async function listAnswers(a: ApiAuth, opts: { search?: unknown; limit?: unknown }) {
  let q = a.db
    .from("knowledge_items")
    .select("id, question, answer, approved, category, updated_at")
    .eq("organization_id", a.orgId)
    .order("updated_at", { ascending: false })
    .limit(clamp(opts.limit, 1, 100, 30));
  const s = typeof opts.search === "string" ? opts.search.replace(/[%,()]/g, "").trim().slice(0, 60) : "";
  if (s) q = q.or(`question.ilike.%${s}%,answer.ilike.%${s}%`);
  const { data } = await q;
  return data ?? [];
}

export async function addAnswer(a: ApiAuth, args: { question?: unknown; answer?: unknown }) {
  if (!a.canWrite) return readOnly;
  const question = text(args.question, 300);
  const answer = text(args.answer, 2000);
  if (question.length < 3 || answer.length < 2) return { ok: false as const, error: "missing_text", hint: "Give the question callers ask and the answer Hajib should give." };
  const { data } = await a.db
    .from("knowledge_items")
    .insert({ organization_id: a.orgId, question, answer, approved: true, category: "faq", source: "added from an AI assistant" })
    .select("id, question, answer")
    .maybeSingle();
  return data ? { ok: true as const, answer: data, note: "Approved and used from the next call." } : { ok: false as const, error: "failed" };
}

export async function updateAnswer(a: ApiAuth, args: { answer_id?: unknown; question?: unknown; answer?: unknown }) {
  if (!a.canWrite) return readOnly;
  if (typeof args.answer_id !== "string" || !ID.test(args.answer_id)) return { ok: false as const, error: "bad_id" };
  const changes: Record<string, unknown> = { updated_at: new Date().toISOString(), approved: true };
  if (args.question !== undefined) changes.question = text(args.question, 300);
  if (args.answer !== undefined) changes.answer = text(args.answer, 2000);
  if ((changes.question as string | undefined) === "" || (changes.answer as string | undefined) === "") return { ok: false as const, error: "missing_text" };
  const { data } = await a.db.from("knowledge_items").update(changes).eq("organization_id", a.orgId).eq("id", args.answer_id).select("id, question, answer").maybeSingle();
  return data ? { ok: true as const, answer: data } : { ok: false as const, error: "not_found" };
}

export async function removeAnswer(a: ApiAuth, id: unknown) {
  if (!a.canWrite) return readOnly;
  if (typeof id !== "string" || !ID.test(id)) return { ok: false as const, error: "bad_id" };
  const { data } = await a.db.from("knowledge_items").delete().eq("organization_id", a.orgId).eq("id", id).select("id").maybeSingle();
  return data ? { ok: true as const, removed: data.id } : { ok: false as const, error: "not_found" };
}

export async function listUnanswered(a: ApiAuth, opts: { limit?: unknown }) {
  const { data } = await a.db
    .from("knowledge_gaps")
    .select("id, question, times, last_asked_at")
    .eq("organization_id", a.orgId)
    .eq("status", "open")
    .order("times", { ascending: false })
    .limit(clamp(opts.limit, 1, 100, 25));
  return data ?? [];
}

export async function answerUnanswered(a: ApiAuth, args: { question_id?: unknown; answer?: unknown }) {
  if (!a.canWrite) return readOnly;
  if (typeof args.question_id !== "string" || !ID.test(args.question_id)) return { ok: false as const, error: "bad_id" };
  const answer = text(args.answer, 2000);
  if (answer.length < 2) return { ok: false as const, error: "missing_text" };
  const { data: gap } = await a.db.from("knowledge_gaps").select("id, question").eq("organization_id", a.orgId).eq("id", args.question_id).eq("status", "open").maybeSingle();
  if (!gap) return { ok: false as const, error: "not_found" };
  const { data } = await a.db
    .from("knowledge_items")
    .insert({ organization_id: a.orgId, question: String(gap.question).slice(0, 300), answer, approved: true, category: "faq", source: "answered from a caller's question" })
    .select("id, question, answer")
    .maybeSingle();
  if (!data) return { ok: false as const, error: "failed" };
  await a.db.from("knowledge_gaps").update({ status: "answered" }).eq("organization_id", a.orgId).eq("id", gap.id);
  return { ok: true as const, answer: data };
}

// Replace the regular week. days: [{ day: "monday", opens: "09:00", closes: "17:00" }], several
// windows a day allowed; a day left out is closed. An empty list closes every day.
export async function setWeeklyHours(a: ApiAuth, args: { days?: unknown; label?: unknown }) {
  if (!a.canWrite) return readOnly;
  if (!Array.isArray(args.days) || args.days.length > 28) return { ok: false as const, error: "bad_days" };
  const label = text(args.label, 40) || "Office";
  const rows = [];
  for (const d of args.days as Array<Record<string, unknown>>) {
    const weekday = DAYS.indexOf(String(d?.day ?? "").toLowerCase());
    const opens = String(d?.opens ?? "");
    const closes = String(d?.closes ?? "");
    if (weekday < 0 || !TIME_RE.test(opens) || !TIME_RE.test(closes) || opens >= closes) {
      return { ok: false as const, error: "bad_window", hint: "Each entry needs day (sunday to saturday), opens and closes as HH:MM, 24 hours, opens before closes.", entry: d };
    }
    rows.push({ organization_id: a.orgId, label, weekday, opens, closes });
  }
  const del = await a.db.from("hours_windows").delete().eq("organization_id", a.orgId).eq("label", label);
  if (del.error) return { ok: false as const, error: "failed" };
  if (rows.length) {
    const ins = await a.db.from("hours_windows").insert(rows);
    if (ins.error) return { ok: false as const, error: "failed" };
  }
  return { ok: true as const, label, windows: rows.map((r) => ({ day: DAYS[r.weekday], opens: r.opens, closes: r.closes })), note: "Used from the next call." };
}

// A holiday or special day: closed all day, or open for special hours.
export async function addClosure(a: ApiAuth, args: { date?: unknown; closed?: unknown; opens?: unknown; closes?: unknown; note?: unknown }) {
  if (!a.canWrite) return readOnly;
  const on_date = String(args.date ?? "");
  if (!DATE_RE.test(on_date) || Number.isNaN(Date.parse(on_date))) return { ok: false as const, error: "bad_date", hint: "Use YYYY-MM-DD." };
  if (on_date < new Date().toISOString().slice(0, 10)) return { ok: false as const, error: "past_date" };
  const closed = args.closed !== false;
  const opens = closed ? null : String(args.opens ?? "");
  const closes = closed ? null : String(args.closes ?? "");
  if (!closed && (!TIME_RE.test(opens!) || !TIME_RE.test(closes!) || opens! >= closes!)) return { ok: false as const, error: "bad_hours" };
  const { data } = await a.db
    .from("schedule_exceptions")
    .insert({ organization_id: a.orgId, on_date, closed, opens, closes, note: text(args.note, 120) })
    .select("id, on_date, closed, opens, closes, note")
    .maybeSingle();
  return data ? { ok: true as const, closure: data } : { ok: false as const, error: "failed" };
}

export async function removeClosure(a: ApiAuth, id: unknown) {
  if (!a.canWrite) return readOnly;
  if (typeof id !== "string" || !ID.test(id)) return { ok: false as const, error: "bad_id" };
  const { data } = await a.db.from("schedule_exceptions").delete().eq("organization_id", a.orgId).eq("id", id).select("id").maybeSingle();
  return data ? { ok: true as const, removed: data.id } : { ok: false as const, error: "not_found" };
}
