import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingState, BillingStore } from "../core/billing";
import type { Order, OrderStore } from "../core/provisioning";

const LIVE = ["pending", "purchased", "active"];
const ORDER_COLS = "id, organization_id, e164, status, twilio_sid, created_at";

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
        .in("status", LIVE)
        .maybeSingle();
      must(error);
      return (data as Order | null) ?? null;
    },
    async createOrder(organizationId, e164, userId) {
      const { data, error } = await db
        .from("number_orders")
        .insert({ organization_id: organizationId, e164, requested_by: userId })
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
    async attachNumber(organizationId, e164, twilioSid) {
      const { error } = await db.from("phone_numbers").insert({
        organization_id: organizationId,
        e164,
        twilio_sid: twilioSid,
        source: "self_serve",
        label: "Main line",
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
