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
