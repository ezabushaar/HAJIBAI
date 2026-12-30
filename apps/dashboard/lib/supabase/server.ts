import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { activeSupport } from "@/lib/server/support";
import { redirect } from "next/navigation";
import { fakeOn, fakeSupabase } from "./fake";

// Browser-user client: uses the publishable key and the signed-in user's session, so row level
// security decides what is visible. The service key never goes through this file.
// The location being viewed, for people with more than one (migration 0054). Sent as a header that
// only narrows what row level security shows; a location the person does not belong to shows nothing.
export const LOCATION_COOKIE = "hajib_org";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function connect(url: string, anon: string, store: Awaited<ReturnType<typeof cookies>>, location?: string) {
  return createServerClient(url, anon, {
    ...(location && UUID.test(location) ? { global: { headers: { "x-hajib-org": location } } } : {}),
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

export async function supabaseServer(location?: string): Promise<ReturnType<typeof connect>> {
  if (fakeOn()) return fakeSupabase() as unknown as ReturnType<typeof connect>;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Supabase settings are missing");
  return connect(url, anon, await cookies(), location);
}

export type OrgContext = { id: string; name: string; role: string; businessType: string };

export async function currentOrg() {
  const base = await supabaseServer();
  const { data: userData } = await base.auth.getUser();
  if (!userData.user) return null;
  // A HAJIB support session (migration 0066): that one business, with staff-level access.
  const support = await activeSupport(userData.user.id).catch(() => null);
  if (support) {
    const scoped = await supabaseServer(support.organization_id);
    const { data: o } = await scoped.from("organizations").select("name, business_type").eq("id", support.organization_id).maybeSingle();
    const org: OrgContext = { id: support.organization_id, name: (o?.name as string) || support.org_name, role: "support", businessType: (o?.business_type as string) || "other" };
    return { supabase: scoped, user: userData.user, org: org as OrgContext | null, support };
  }
  // The signed-in person's OWN memberships (never another member's row, whose role differs).
  // The chosen location (cookie) wins when it is one of theirs; otherwise their first. A stale
  // cookie for a location they left is ignored, so nobody is locked out.
  const { data: rows } = await base
    .from("memberships")
    .select("organization_id, role, organizations(name, business_type)")
    .eq("user_id", userData.user.id)
    .order("created_at");
  const mine = rows ?? [];
  const wanted = (await cookies()).get(LOCATION_COOKIE)?.value ?? "";
  const member = mine.find((m) => m.organization_id === wanted) ?? mine[0];
  if (!member) return { supabase: base, user: userData.user, org: null as OrgContext | null, support: null };
  // Every query from here on sees only this location (row level security, migration 0054). Always
  // named, so an open support session elsewhere never mixes into a person's own business.
  const supabase = await supabaseServer(member.organization_id as string);
  const orgRel = member.organizations as unknown as { name: string; business_type: string } | null;
  const org: OrgContext = {
    id: member.organization_id as string,
    name: orgRel?.name ?? "",
    role: member.role as string,
    businessType: orgRel?.business_type ?? "other",
  };
  return { supabase, user: userData.user, org: org as OrgContext | null, support: null };
}

// For pages that only make sense inside an organization.
export async function requireOrg() {
  const ctx = await currentOrg();
  if (!ctx) redirect("/login");
  if (!ctx.org) redirect("/onboarding");
  return { supabase: ctx.supabase, user: ctx.user, org: ctx.org, support: ctx.support };
}

export const canManage = (role: string) => role === "owner" || role === "admin";
