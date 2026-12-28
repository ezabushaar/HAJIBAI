import type { SupabaseClient } from "@supabase/supabase-js";
import { receptionistStatus, type Status, type StatusFacts } from "@/lib/core/status";

// The one place the dashboard reads receptionist status (Home card and the sidebar), so both
// always say the same thing. Facts come from the voice agent (migration 0059), never settings.
export async function loadReceptionistStatus(
  supabase: SupabaseClient,
  setup: { config?: { published?: boolean; version?: number } | null; number?: unknown },
): Promise<Status & { facts: StatusFacts }> {
  const [beat, routed] = await Promise.all([
    supabase.from("agent_heartbeats").select("last_seen_at").order("last_seen_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("receptionist_status").select("last_routed_call_at, applied_config_version").maybeSingle(),
  ]);
  const facts: StatusFacts = {
    published: !!setup.config?.published,
    hasNumber: !!setup.number,
    heartbeatAt: (beat.data?.last_seen_at as string | undefined) ?? null,
    lastRoutedCallAt: (routed.data?.last_routed_call_at as string | undefined) ?? null,
    configVersion: setup.config?.version ?? null,
    appliedVersion: (routed.data?.applied_config_version as number | undefined) ?? null,
  };
  return { ...receptionistStatus(facts), facts };
}
