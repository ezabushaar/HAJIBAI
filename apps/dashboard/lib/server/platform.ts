import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Feature } from "../core/admin-tools";
import { supabaseServer } from "../supabase/server";

export type PublicSettings = { signupsOpen: boolean; announcement: string; tone: "info" | "warning" };
const OPEN: PublicSettings = { signupsOpen: true, announcement: "", tone: "info" };

// The platform settings every visitor may know. If they cannot be read (for example before the
// admin tools database update), signups stay open and nothing is announced. Read once per request.
export const publicSettings = cache(async (): Promise<PublicSettings> => {
  try {
    const supabase = await supabaseServer();
    const { data, error } = await supabase.rpc("platform_public_settings");
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row) return OPEN;
    return {
      signupsOpen: row.signups_open !== false,
      announcement: String(row.announcement ?? ""),
      tone: row.announcement_tone === "warning" ? "warning" : "info",
    };
  } catch {
    return OPEN;
  }
});

// Has staff turned this feature off for the organization? On unless the database says off.
export async function featureOn(supabase: SupabaseClient, org: string, feature: Feature): Promise<boolean> {
  const { data, error } = await supabase.rpc("feature_enabled", { p_org: org, p_feature: feature });
  return error ? true : data !== false;
}
