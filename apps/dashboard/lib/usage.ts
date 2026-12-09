import type { SupabaseClient } from "@supabase/supabase-js";
import { usageView, type UsageRow, type UsageView } from "@/lib/core/usage";

// Minutes used this period, read with the signed-in user's own access. org_usage() refuses any
// organization the user does not belong to. Null when it cannot be read (for example before
// migration 0012 is applied), so the page simply shows nothing about usage.
export async function loadUsage(supabase: SupabaseClient, organizationId: string): Promise<UsageView | null> {
  try {
    const { data, error } = await supabase.rpc("org_usage", { p_org: organizationId });
    if (error || !Array.isArray(data) || !data.length) return null;
    return usageView(data[0] as UsageRow);
  } catch {
    return null;
  }
}
