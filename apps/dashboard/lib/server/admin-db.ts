import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "./env";
import { fakeOn, fakeSupabase } from "@/lib/supabase/fake";

let cached: SupabaseClient | null = null;

// Service-role database client. It bypasses row level security, so it is used only by the Stripe
// webhook, number provisioning and the platform admin page, and every query names its organization.
export function adminDb(): SupabaseClient {
  // Sample-data mode on a laptop only (never in production): the same sample rows.
  if (fakeOn()) return fakeSupabase() as unknown as SupabaseClient;
  const c = config();
  if (!c.supabaseUrl || !c.serviceKey) throw new Error("Server database access is not configured");
  cached ??= createClient(c.supabaseUrl, c.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
