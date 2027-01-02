import { hangupStaffCall } from "@/lib/core/outbound-flow";
import { outboundDeps } from "@/lib/server/outbound";
import { currentOrg } from "@/lib/supabase/server";

// Outbound calling, see docs/outbound-calls.md. Who is signed in and their organization come from
// the session; the request body is only read by the flow, which never takes a caller ID from it.
export async function POST(req: Request) {
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ error: "signed_out" }, { status: 401 });
  // HAJIB support sessions see the dashboard; they never call, listen to or ring anyone.
  if (ctx.org.role === "support") return Response.json({ error: "support_session" }, { status: 403 });
  const deps = outboundDeps();
  if (!deps) return Response.json({ error: "not_configured" }, { status: 503 });
  const body = await req.json().catch(() => null);
  try {
    const out = await hangupStaffCall(deps, { orgId: ctx.org.id, userId: ctx.user.id, role: ctx.org.role }, body);
    return Response.json(out.body, { status: out.status, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("outbound hangup failed", e instanceof Error ? e.message : "unknown error");
    return Response.json({ error: "voice_unavailable" }, { status: 502 });
  }
}
