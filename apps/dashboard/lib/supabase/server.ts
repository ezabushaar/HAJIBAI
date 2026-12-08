import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Browser-user client: uses the ANON key and the signed-in user's session, so row level
// security decides what is visible. Never put the service role key in this app.
export async function supabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase settings are missing");
  const store = await cookies();
  return createServerClient(url, anon, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try {
          items.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies are read-only there. Safe to ignore.
        }
      },
    },
  });
}

export async function currentOrg() {
  const supabase = await supabaseServer();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: member } = await supabase
    .from("memberships")
    .select("organization_id, role, organizations(name)")
    .limit(1)
    .maybeSingle();
  if (!member) return { supabase, user: userData.user, org: null as null };
  const orgRel = member.organizations as unknown as { name: string } | null;
  return {
    supabase,
    user: userData.user,
    org: { id: member.organization_id as string, name: orgRel?.name ?? "", role: member.role as string },
  };
}
