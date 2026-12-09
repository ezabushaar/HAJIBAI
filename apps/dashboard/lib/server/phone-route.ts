import "server-only";
import type { FlowResult } from "@/lib/core/outbound-flow";
import type { PhoneDeps, PhoneWho } from "@/lib/core/phone-flow";
import { currentOrg } from "@/lib/supabase/server";
import { ipHash, phoneDeps } from "./phone";

// Shared shell for the phone routes: who is signed in comes from the session, never the body.
export async function phoneRoute(req: Request, step: (deps: PhoneDeps, who: PhoneWho, body: unknown) => Promise<FlowResult>) {
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ error: "signed_out" }, { status: 401 });
  const deps = phoneDeps();
  if (!deps) return Response.json({ error: "not_configured" }, { status: 503 });
  const body = await req.json().catch(() => null);
  try {
    const out = await step(deps, { orgId: ctx.org.id, userId: ctx.user.id, role: ctx.org.role, ipHash: ipHash(req) }, body);
    return Response.json(out.body, { status: out.status, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("phone step failed", e instanceof Error ? e.message : "unknown error");
    return Response.json({ error: "voice_unavailable" }, { status: 502 });
  }
}
