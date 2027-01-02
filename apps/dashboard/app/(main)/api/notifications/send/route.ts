import { timingSafeEqual } from "node:crypto";
import { deliverPending } from "@/lib/core/notify";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { notifySenders, outboxStore } from "@/lib/server/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

// Delivers staff notifications waiting in the outbox. Called on a schedule (every few minutes,
// for retries) and by the voice agent right after it saves a message (so staff hear at once).
// Only callers holding CRON_SECRET get in. While ALLOW_REAL_OUTBOUND is off nothing is sent:
// each notification is recorded as "would send".
async function run(request: Request) {
  const c = config();
  if (!c.cronSecret || !c.serviceKey) return new Response("notifications are not configured", { status: 503 });
  const auth = request.headers.get("authorization") ?? "";
  if (!same(auth, `Bearer ${c.cronSecret}`)) return new Response("unauthorized", { status: 401 });
  try {
    const result = await deliverPending({
      store: outboxStore(adminDb()),
      senders: c.allowRealOutbound ? notifySenders() : {},
      allowRealOutbound: c.allowRealOutbound,
      siteUrl: c.siteUrl,
    });
    return Response.json({ ok: true, realOutbound: c.allowRealOutbound, ...result });
  } catch (e) {
    console.error("notification sender failed", e instanceof Error ? e.message : "unknown error");
    return new Response("sender failed", { status: 500 });
  }
}

export const GET = run;
export const POST = run;
