import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingState, BillingStore } from "../core/billing";
import type { Order, OrderStore } from "../core/provisioning";

const LIVE = ["pending", "purchased", "active"];
const ORDER_COLS = "id, organization_id, e164, status, twilio_sid, carrier, created_at, kind, for_user";
const OPEN = ["pending", "purchased"];

const must = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

async function billing(db: SupabaseClient, organizationId: string): Promise<BillingState> {
  const { data, error } = await db
    .from("billing_accounts")
    .select("plan, status, stripe_subscription_id, trial_ends_at, trial_call_limit")
    .eq("organization_id", organizationId)
    .maybeSingle();
  must(error);
  return (data as BillingState) ?? null;
}

async function audit(
  db: SupabaseClient,
  organizationId: string,
  userId: string | null,
  action: string,
  detail: Record<string, unknown>,
) {
  const { error } = await db
    .from("audit_events")
    .insert({ organization_id: organizationId, actor_user_id: userId, action, detail });
  must(error);
}

export function orderStore(db: SupabaseClient): OrderStore {
  return {
    billing: (organizationId) => billing(db, organizationId),
    async platformNumberCount() {
      const { count, error } = await db
        .from("number_orders")
        .select("id", { count: "exact", head: true })
        .in("status", LIVE);
      must(error);
      return count ?? 0;
    },
    async liveOrder(organizationId) {
      const { data, error } = await db
        .from("number_orders")
        .select(ORDER_COLS)
        .eq("organization_id", organizationId)
        .in("status", OPEN)
        .maybeSingle();
      must(error);
      return (data as Order | null) ?? null;
    },
    async numbers(organizationId) {
      const [{ count, error }, { data: main, error: e2 }] = await Promise.all([
        db.from("phone_numbers").select("e164", { count: "exact", head: true }).eq("organization_id", organizationId),
        db.from("number_orders").select("id").eq("organization_id", organizationId).eq("status", "active").eq("kind", "main").limit(1),
      ]);
      must(error);
      must(e2);
      // A business set up by hand (no orders) still counts its first number as the main one.
      return { hasMain: (main?.length ?? 0) > 0 || (count ?? 0) > 0, count: count ?? 0 };
    },
    async assignDirect(organizationId, userId, e164) {
      const { error } = await db.from("team_lines").update({ direct_e164: e164 }).eq("organization_id", organizationId).eq("user_id", userId);
      must(error);
    },
    async createOrder(organizationId, e164, userId, kind, forUser, carrier) {
      const { data, error } = await db
        .from("number_orders")
        .insert({ organization_id: organizationId, e164, requested_by: userId, kind, for_user: forUser, carrier: carrier ?? "twilio" })
        .select(ORDER_COLS)
        .single();
      if (error?.code === "23505") return null; // another live order exists
      must(error);
      return data as Order;
    },
    async setOrder(orderId, patch) {
      const { error } = await db
        .from("number_orders")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("id", orderId);
      must(error);
    },
    async attachNumber(organizationId, e164, twilioSid, kind, carrier) {
      const { error } = await db.from("phone_numbers").insert({
        organization_id: organizationId,
        e164,
        twilio_sid: twilioSid,
        carrier: carrier ?? "twilio",
        source: "self_serve",
        label: kind === "direct" ? "Direct line" : "Main line",
      });
      if (!error) return;
      if (error.code !== "23505") must(error);
      const { data, error: readError } = await db
        .from("phone_numbers")
        .select("organization_id")
        .eq("e164", e164)
        .maybeSingle();
      must(readError);
      if (data?.organization_id !== organizationId) throw new Error("number is already in use elsewhere");
    },
    audit: (organizationId, userId, action, detail) => audit(db, organizationId, userId, action, detail),
  };
}

export function billingStore(db: SupabaseClient): BillingStore {
  return {
    async eventSeen(id) {
      const { data, error } = await db.from("stripe_events").select("id").eq("id", id).maybeSingle();
      must(error);
      return !!data;
    },
    async markEvent(id, type) {
      const { error } = await db.from("stripe_events").upsert({ id, type }, { onConflict: "id", ignoreDuplicates: true });
      must(error);
    },
    billing: (organizationId) => billing(db, organizationId),
    async orgForCustomer(customerId) {
      const { data, error } = await db
        .from("billing_accounts")
        .select("organization_id")
        .eq("stripe_customer_id", customerId)
        .maybeSingle();
      must(error);
      return (data?.organization_id as string | undefined) ?? null;
    },
    async saveSubscription(organizationId, patch) {
      const { error } = await db
        .from("billing_accounts")
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq("organization_id", organizationId);
      must(error);
    },
    audit: (organizationId, action, detail) => audit(db, organizationId, null, action, detail),
  };
}
