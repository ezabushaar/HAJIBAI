"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// The signed-in person's own client in the browser (publishable key and their session), so row
// level security decides everything it can see or change. One per tab.
let client: SupabaseClient | null = null;
export function createClient(): SupabaseClient {
  if (!client) client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  return client;
}
