import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { fakeOn, fakeSupabase } from "./fake";

// Browser-user client: uses the publishable key and the signed-in user's session, so row level
// security decides what is visible. The service key never goes through this file.
function connect(url: string, anon: string, store: Awaited<ReturnType<typeof cookies>>) {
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

export async function supabaseServer(): Promise<ReturnType<typeof connect>> {
  if (fakeOn()) return fakeSupabase() as unknown as ReturnType<typeof connect>;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase settings are missing");
  return connect(url, anon, await cookies());
}

export type OrgContext = { id: string; name: string; role: string; businessType: string };

export async function currentOrg() {
  const supabase = await supabaseServer();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data: member } = await supabase
    .from("memberships")
    .select("organization_id, role, organizations(name, business_type)")
    .limit(1)
    .maybeSingle();
  if (!member) return { supabase, user: userData.user, org: null as OrgContext | null };
  const orgRel = member.organizations as unknown as { name: string; business_type: string } | null;
  const org: OrgContext = {
    id: member.organization_id as string,
    name: orgRel?.name ?? "",
    role: member.role as string,
    businessType: orgRel?.business_type ?? "other",
  };
  return { supabase, user: userData.user, org: org as OrgContext | null };
}

// For pages that only make sense inside an organization.
export async function requireOrg() {
  const ctx = await currentOrg();
  if (!ctx) redirect("/login");
  if (!ctx.org) redirect("/onboarding");
  return { supabase: ctx.supabase, user: ctx.user, org: ctx.org };
}

export const canManage = (role: string) => role === "owner" || role === "admin";
