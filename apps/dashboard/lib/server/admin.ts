import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { HANG_UP_SECONDS, mrr, revenueByMonth, type AdminOrgRow, type InvoiceForRevenue, type Revenue, type DailyRow, type Mrr, type SubscriptionForMrr } from "../core/admin";
import { adminCan, isStaffRole, RATE_LIMITS, type AdminCap, type AdminRole } from "../core/admin-tools";
import { supabaseServer } from "../supabase/server";
import { adminDb } from "./admin-db";
import { integrationStatus, isPlatformAdmin } from "./env";
import { stripe } from "./stripe";

// Who is a platform admin: the owners named in PLATFORM_ADMIN_EMAILS, and staff that an owner added
// from the panel (the platform_admins table). Read once per request.
export const platformAdminRole = cache(async (email: string | null | undefined): Promise<AdminRole | null> => {
  if (!email) return null;
  if (isPlatformAdmin(email)) return "owner";
  if (!integrationStatus().serverDatabase) return null;
  try {
    const db = adminDb();
    const { data, error } = await db.from("platform_admins").select("email, role").eq("email", email.toLowerCase()).maybeSingle();
    if (!error) return data ? (isStaffRole(data.role) ? data.role : "readonly") : null;
    // Before migration 0028 there is no role column: everyone in the table is full staff.
    if (!/role/.test(error.message)) return null;
    const old = await db.from("platform_admins").select("email").eq("email", email.toLowerCase()).maybeSingle();
    return !old.error && old.data ? "staff" : null;
  } catch {
    return null;
  }
});

export type Gate = { ok: true; user: User; role: AdminRole } | { ok: false; code: "role" | "rate"; user: User; role: AdminRole };

// For actions: the caller's role must allow this kind of change, and they must not be over the
// rate limit. Pages only need requireAdmin. The caller sends the person back with ?error=role or
// ?error=rate when this says no.
export async function adminGate(cap: AdminCap): Promise<Gate> {
  const ctx = await requireAdmin();
  if (!adminCan(ctx.role, cap)) return { ok: false, code: "role", ...ctx };
  if (await overRate(ctx.user.id, cap === "export")) return { ok: false, code: "rate", ...ctx };
  return { ok: true, ...ctx };
}

export const GATE_TEXT = {
  role: "Your staff role does not allow this change. Ask an owner.",
  rate: `Too many changes in a short time. At most ${RATE_LIMITS.actionsPerMinute} a minute and ${RATE_LIMITS.exportsPerHour} downloads an hour.`,
} as const;

// Counts the caller's own audit events. Fails open if the log cannot be read, since the database
// functions still check every change.
async function overRate(userId: string, exporting: boolean): Promise<boolean> {
  if (!serverDbReady()) return false;
  const windowMs = exporting ? 3_600_000 : 60_000;
  const limit = exporting ? RATE_LIMITS.exportsPerHour : RATE_LIMITS.actionsPerMinute;
  let query = adminDb()
    .from("audit_events")
    .select("id", { count: "exact", head: true })
    .eq("actor_user_id", userId)
    .gte("created_at", new Date(Date.now() - windowMs).toISOString());
  query = exporting ? query.in("action", ["admin.orgs_exported", "admin.usage_exported"]) : query.like("action", "admin.%");
  const { count, error } = await query;
  return !error && (count ?? 0) >= limit;
}

// Every admin page and action starts here. Anyone who is not a platform admin gets a plain
// "not found", so the panel does not admit it exists.
export async function requireAdmin(): Promise<{ user: User; role: AdminRole }> {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  const role = await platformAdminRole(data.user?.email);
  if (!data.user || !role) notFound();
  return { user: data.user, role };
}

export async function requirePlatformAdmin(): Promise<User> {
  return (await requireAdmin()).user;
}

export type Loaded<T> = { ok: true; data: T } | { ok: false; reason: string };

const fail = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

export function serverDbReady(): boolean {
  return integrationStatus().serverDatabase;
}

export async function loadOrgRows(sinceDays = 30): Promise<Loaded<AdminOrgRow[]>> {
  if (!serverDbReady()) return fail("The server database key is not set.");
  const since = new Date(Date.now() - sinceDays * 86_400_000).toISOString();
  const { data, error } = await adminDb().rpc("admin_org_rows", { p_since: since });
  if (error) return fail(error.message);
  return { ok: true, data: (data ?? []) as AdminOrgRow[] };
}

export async function loadDaily(days: number, organizationId?: string): Promise<Loaded<DailyRow[]>> {
  if (!serverDbReady()) return fail("The server database key is not set.");
  const { data, error } = await adminDb().rpc("admin_daily", {
    p_days: days,
    p_hang_up_seconds: HANG_UP_SECONDS,
    ...(organizationId ? { p_org: organizationId } : {}),
  });
  if (error) return fail(error.message);
  return { ok: true, data: (data ?? []) as DailyRow[] };
}

// MRR is read from Stripe: every active or past-due subscription, counted only when its id is
// one of ours. Cached for five minutes so the page does not page through Stripe on every load.
let mrrCache: { at: number; key: string; value: Loaded<Mrr> } | null = null;
const MRR_TTL_MS = 5 * 60 * 1000;
const MAX_SUBSCRIPTIONS = 5000;

export async function loadMrr(platformSubscriptionIds: Set<string>): Promise<Loaded<Mrr>> {
  const s = stripe();
  if (!s) return fail("The Stripe secret key is not set.");
  if (!platformSubscriptionIds.size) return { ok: true, data: { byCurrency: {}, subscriptions: 0, skippedItems: 0 } };
  const key = [...platformSubscriptionIds].sort().join(",");
  if (mrrCache && mrrCache.key === key && Date.now() - mrrCache.at < MRR_TTL_MS) return mrrCache.value;
  let value: Loaded<Mrr>;
  try {
    const subs: SubscriptionForMrr[] = [];
    for (const status of ["active", "past_due"] as const) {
      for await (const sub of s.subscriptions.list({ status, limit: 100 })) {
        subs.push({
          id: sub.id,
          status: sub.status,
          items: sub.items.data.map((it) => ({
            quantity: it.quantity ?? null,
            unit_amount: it.price.unit_amount,
            currency: it.price.currency,
            interval: it.price.recurring?.interval ?? "",
            interval_count: it.price.recurring?.interval_count ?? 0,
          })),
        });
        if (subs.length >= MAX_SUBSCRIPTIONS) throw new Error(`more than ${MAX_SUBSCRIPTIONS} subscriptions, not counted`);
      }
    }
    value = { ok: true, data: mrr(subs, platformSubscriptionIds) };
  } catch (e) {
    value = fail(e instanceof Error ? `Stripe: ${e.message}` : "Stripe could not be read.");
  }
  mrrCache = { at: Date.now(), key, value };
  return value;
}

// Paid invoices for the last twelve months, read from Stripe and cached for an hour.
let revenueCache: { at: number; key: string; value: Loaded<Revenue> } | null = null;
const REVENUE_TTL_MS = 60 * 60 * 1000;
const MAX_INVOICES = 10000;

export async function loadRevenue(platformSubscriptionIds: Set<string>): Promise<Loaded<Revenue>> {
  const s = stripe();
  if (!s) return fail("The Stripe secret key is not set.");
  const key = [...platformSubscriptionIds].sort().join(",");
  if (revenueCache && revenueCache.key === key && Date.now() - revenueCache.at < REVENUE_TTL_MS) return revenueCache.value;
  let value: Loaded<Revenue>;
  try {
    const now = Date.now();
    const since = Math.floor(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() - 11, 1) / 1000);
    const invoices: InvoiceForRevenue[] = [];
    if (platformSubscriptionIds.size) {
      for await (const inv of s.invoices.list({ status: "paid", created: { gte: since }, limit: 100 })) {
        const sub = inv.parent?.subscription_details?.subscription;
        invoices.push({
          subscription: typeof sub === "string" ? sub : (sub?.id ?? null),
          paidAt: inv.status_transitions?.paid_at ?? null,
          amountPaid: inv.amount_paid,
          currency: inv.currency,
        });
        if (invoices.length >= MAX_INVOICES) throw new Error(`more than ${MAX_INVOICES} invoices, not counted`);
      }
    }
    value = { ok: true, data: revenueByMonth(invoices, platformSubscriptionIds, now) };
  } catch (e) {
    value = fail(e instanceof Error ? `Stripe: ${e.message}` : "Stripe could not be read.");
  }
  revenueCache = { at: Date.now(), key, value };
  return value;
}

export function stripeMode(): string | null {
  return integrationStatus().stripeMode;
}

export type OrgDetail = {
  org: { id: string; name: string; slug: string; status: string; business_type: string; created_at: string; created_by: string | null };
  billing: {
    plan: string;
    status: string;
    trial_ends_at: string | null;
    trial_call_limit: number;
    stripe_customer_id: string | null;
    stripe_subscription_id: string | null;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
    updated_at: string;
  } | null;
  config: { display_name: string; timezone: string; published: boolean; approved_at: string | null; updated_at: string; voice: string } | null;
  numbers: Array<{ e164: string; source: string; created_at: string }>;
  orders: Array<{ id: string; e164: string; status: string; error: string | null; updated_at: string }>;
  members: Array<{ user_id: string; role: string; created_at: string; email: string | null }>;
  callsTotal: number;
  recentCalls: Array<{ id: string; started_at: string; duration_seconds: number | null; ended_reason: string | null }>;
  audit: Array<{ id: number; action: string; actor_user_id: string | null; detail: Record<string, unknown>; created_at: string }>;
  actorEmails: Map<string, string>;
};

// Everything the detail page shows, read with the server role and always filtered by this one
// organization. Emails come from the auth service and are shown only on this page.
export async function loadOrgDetail(id: string): Promise<Loaded<OrgDetail | null>> {
  if (!serverDbReady()) return fail("The server database key is not set.");
  const db = adminDb();
  const [o, b, c, n, ord, m, total, calls, au] = await Promise.all([
    db.from("organizations").select("id, name, slug, status, business_type, created_at, created_by").eq("id", id).maybeSingle(),
    db.from("billing_accounts")
      .select("plan, status, trial_ends_at, trial_call_limit, stripe_customer_id, stripe_subscription_id, current_period_end, cancel_at_period_end, updated_at")
      .eq("organization_id", id).maybeSingle(),
    db.from("receptionist_configs").select("display_name, timezone, published, approved_at, updated_at, voice").eq("organization_id", id).maybeSingle(),
    db.from("phone_numbers").select("e164, source, created_at").eq("organization_id", id).order("created_at"),
    db.from("number_orders").select("id, e164, status, error, updated_at").eq("organization_id", id).order("updated_at", { ascending: false }).limit(10),
    db.from("memberships").select("user_id, role, created_at").eq("organization_id", id).order("created_at"),
    db.from("calls").select("id", { count: "exact", head: true }).eq("organization_id", id),
    db.from("calls").select("id, started_at, duration_seconds, ended_reason").eq("organization_id", id).order("started_at", { ascending: false }).limit(15),
    db.from("audit_events").select("id, action, actor_user_id, detail, created_at").eq("organization_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  const failed = [o, b, c, n, ord, m, total, calls, au].find((r) => r.error);
  if (failed?.error) return fail(failed.error.message);
  if (!o.data) return { ok: true, data: null };

  const members = (m.data ?? []) as Array<{ user_id: string; role: string; created_at: string }>;
  const audit = (au.data ?? []) as OrgDetail["audit"];
  const ids = [...new Set([...members.map((x) => x.user_id), ...audit.map((a) => a.actor_user_id).filter((x): x is string => !!x)])];
  const emails = new Map<string, string>();
  await Promise.all(
    ids.slice(0, 40).map(async (uid) => {
      try {
        const { data } = await db.auth.admin.getUserById(uid);
        if (data.user?.email) emails.set(uid, data.user.email);
      } catch {
        // An email we cannot read is shown as unknown, never guessed.
      }
    }),
  );

  return {
    ok: true,
    data: {
      org: o.data as OrgDetail["org"],
      billing: (b.data as OrgDetail["billing"]) ?? null,
      config: (c.data as OrgDetail["config"]) ?? null,
      numbers: (n.data ?? []) as OrgDetail["numbers"],
      orders: (ord.data ?? []) as OrgDetail["orders"],
      members: members.map((x) => ({ ...x, email: emails.get(x.user_id) ?? null })),
      callsTotal: total.count ?? 0,
      recentCalls: (calls.data ?? []) as OrgDetail["recentCalls"],
      audit,
      actorEmails: emails,
    },
  };
}
