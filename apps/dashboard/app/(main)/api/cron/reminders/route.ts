import { localLabel } from "@/lib/core/booking";
import { adminDb } from "@/lib/server/admin-db";
import { sendCallerText } from "@/lib/server/caller-sms";
import { config } from "@/lib/server/env";

export const maxDuration = 60;

// Texts a reminder for appointments starting 12 to 36 hours from now (the cron runs daily), once each. Only for
// businesses that turned texts to callers on; sendCallerText checks that and the limits.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!config().textingFeature) return Response.json({ sent: 0, reason: "texting on hold" });
  // Each business's own texting approval is checked when its reminder is sent (sendCallerText).
  const anyApproved = (await adminDb().from("text_registrations").select("organization_id", { count: "exact", head: true }).eq("status", "approved")).count ?? 0;
  if (!config().callerSms && !anyApproved) return Response.json({ sent: 0, reason: "off" });
  const db = adminDb();
  const from = new Date(Date.now() + 12 * 3_600_000).toISOString();
  const to = new Date(Date.now() + 36 * 3_600_000).toISOString();
  const { data } = await db
    .from("bookings")
    .select("id, organization_id, service_name, starts_at, caller_phone")
    .eq("status", "booked")
    .is("reminded_at", null)
    .gte("starts_at", from)
    .lt("starts_at", to)
    .limit(200);
  let sent = 0;
  for (const b of data ?? []) {
    const phone = String(b.caller_phone ?? "").replace(/[^\d+]/g, "");
    const e164 = /^\+1\d{10}$/.test(phone) ? phone : /^1?\d{10}$/.test(phone) ? `+1${phone.slice(-10)}` : "";
    await db.from("bookings").update({ reminded_at: new Date().toISOString() }).eq("id", b.id);
    if (!e164) continue;
    const { data: cfg } = await db.from("receptionist_configs").select("timezone").eq("organization_id", b.organization_id).maybeSingle();
    const r = await sendCallerText(String(b.organization_id), {
      to: e164,
      callId: null,
      kind: "reminder",
      service: String(b.service_name),
      when: localLabel(Date.parse(String(b.starts_at)), (cfg?.timezone as string) || "America/New_York"),
    }).catch(() => null);
    if (r?.ok) sent++;
  }
  return Response.json({ sent });
}
