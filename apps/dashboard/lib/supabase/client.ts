"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// The signed-in person's own client in the browser (publishable key and their session), so row
// level security decides everything it can see or change. One per tab.
let client: SupabaseClient | null = null;
export function createClient(): SupabaseClient {
  if (!client) {
    // The location being viewed (see lib/supabase/server.ts): only narrows what is visible.
    const active = typeof document === "undefined" ? "" : (document.cookie.match(/(?:^|; )hajib_org=([0-9a-f-]{36})/i)?.[1] ?? "");
    client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, active ? { global: { headers: { "x-hajib-org": active } } } : undefined);
  }
  return client;
}
