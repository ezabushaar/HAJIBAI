import { supabaseServer, currentOrg } from "@/lib/supabase/server";

// What the phone bar shows: calls ringing for me right now, and 911 calls from my business in the
// last two hours that I have not marked seen. Read as the signed-in person (row level security).
export async function GET() {
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ rings: [], alerts: [] }, { status: 401 });
  // HAJIB support sessions see the dashboard; they never call, listen to or ring anyone.
  if (ctx.org.role === "support") return Response.json({ error: "support_session" }, { status: 403 });
  const db = await supabaseServer();
  const now = new Date();
  const [rings, alerts] = await Promise.all([
    db
      .from("rings")
      .select("id, kind, from_label, from_e164, created_at")
      .eq("organization_id", ctx.org.id)
      .eq("status", "ringing")
      .gt("expires_at", now.toISOString())
      .order("created_at", { ascending: false })
      .limit(3),
    db
      .from("emergency_calls")
      .select("id, dialed, caller_name, location_text, placed_at, seen_by")
      .eq("organization_id", ctx.org.id)
      .gt("placed_at", new Date(now.getTime() - 2 * 3_600_000).toISOString())
      .order("placed_at", { ascending: false })
      .limit(5),
  ]);
  return Response.json(
    {
      rings: rings.data ?? [],
      alerts: (alerts.data ?? []).filter((a) => !((a.seen_by as string[]) ?? []).includes(ctx.user.id)).map(({ seen_by: _s, ...a }) => a),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
