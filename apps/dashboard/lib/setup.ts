import type { SupabaseClient } from "@supabase/supabase-js";
import { canTakeCalls, needsCheckout, type BillingState } from "@/lib/core/billing";

export type BillingRow = {
  plan: "pilot" | "standard";
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_customer_id: string | null;
};

// Where an organization stands in setup. Read with the signed-in user's own access, so row level
// security guarantees it only ever describes that user's organization.
export async function loadSetup(supabase: SupabaseClient) {
  const [cfg, billing, numbers, orders, hours] = await Promise.all([
    supabase.from("receptionist_configs").select("display_name, greeting, published, version, timezone").maybeSingle(),
    supabase.from("billing_accounts").select("plan, status, current_period_end, cancel_at_period_end, stripe_customer_id").maybeSingle(),
    supabase.from("phone_numbers").select("e164, label").order("created_at").limit(1),
    supabase.from("number_orders").select("id, e164, status").in("status", ["pending", "purchased"]).limit(1),
    supabase.from("hours_windows").select("id", { count: "exact", head: true }),
  ]);
  const billingRow = (billing.data as BillingRow | null) ?? null;
  const state: BillingState = billingRow ? { plan: billingRow.plan, status: billingRow.status } : null;
  const number = numbers.data?.[0]?.e164 ?? null;
  return {
    config: cfg.data,
    billing: billingRow,
    billingState: state,
    number: number as string | null,
    openOrder: (orders.data?.[0] as { id: string; e164: string; status: string } | undefined) ?? null,
    hoursCount: hours.count ?? 0,
    steps: {
      basics: !!cfg.data?.greeting,
      plan: canTakeCalls(state),
      number: !!number,
      live: !!cfg.data?.published,
    },
    needsCheckout: needsCheckout(state),
  };
}

export type Setup = Awaited<ReturnType<typeof loadSetup>>;
