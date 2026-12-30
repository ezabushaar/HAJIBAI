import { outsideCallReadiness, emergencyNumberFor } from "@/lib/core/phone-system";
import { currentOrg } from "@/lib/supabase/server";
import { after } from "next/server";
import { e911ProvisioningOn, ipHash, loadPhoneContext, syncNumberE911 } from "@/lib/server/phone";
import { config } from "@/lib/server/env";

// What the phone needs on start: this person's line, whether outside calls are ready (and if not,
// why), their 911 location choices, and whether calling out is switched on at all.
export async function GET(req: Request) {
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.json({ error: "signed_out" }, { status: 401 });
  // HAJIB support sessions see the dashboard; they never call, listen to or ring anyone.
  if (ctx.org.role === "support") return Response.json({ error: "support_session" }, { status: 403 });
  const c = config();
  if (!c.serviceKey) return Response.json({ error: "not_configured" }, { status: 503 });
  const p = await loadPhoneContext(ctx.org.id, ctx.user.id);
  const ready = outsideCallReadiness({
    line: p.line, noticeAccepted: p.noticeAccepted, ipHash: ipHash(req), now: new Date(),
    company: p.company, numbers: p.numbers, locations: p.locations,
  });
  // The carrier needs a few steps (and minutes) to move an address; take the next one now.
  const mine = emergencyNumberFor(p.line, p.company);
  const row = p.numbers.find((n) => n.e164 === mine);
  if (mine && row?.e911_location_id && row.e911_status !== "registered" && e911ProvisioningOn()) {
    const org = ctx.org.id;
    after(() => syncNumberE911(org, mine).then(() => undefined).catch(() => undefined));
  }
  return Response.json(
    {
      line: p.line && {
        id: p.line.id, extension: p.line.extension, name: p.line.display_name, direct: p.line.direct_e164,
        callerId: p.line.caller_id, locationId: p.line.location_id, ringBrowser: p.line.ring_browser,
      },
      company: p.company,
      emergencyFrom: emergencyNumberFor(p.line, p.company),
      ready,
      noticeAccepted: p.noticeAccepted,
      calling: Boolean(c.livekitWeb && c.allowRealOutbound && c.outboundTrunkId),
      locations: p.locations.map((l) => ({ id: l.id, label: l.label, street: l.street, detail: l.detail, city: l.city, state: l.state, postal: l.postal, personal: Boolean(l.owned_by) })),
      team: p.lines.filter((l) => l.enabled).map((l) => ({ extension: l.extension, name: l.display_name })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
