import { callEmail, shouldEmailCall } from "@/lib/core/call-email";
import { formatPhone } from "@/lib/core/phone";
import { after } from "next/server";
import { adminDb } from "@/lib/server/admin-db";
import { syncCallToCrm } from "@/lib/server/crm";
import { config } from "@/lib/server/env";
import { sendMail } from "@/lib/server/mailer";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The voice agent calls this when a call ends, with only the call's id. Nothing in the request is
// trusted beyond that id: the call is looked up here, must have just finished, and is claimed in
// one update so it is emailed at most once. The email goes only to that organization's owners and
// admins. Anyone who somehow had a call id could at most cause that one email to be sent once.
export async function POST(req: Request) {
  const c = config();
  let id = "";
  try {
    const body = await req.json();
    id = String(body?.call_id ?? "");
  } catch {}
  if (!ID.test(id)) return Response.json({ error: "bad_request" }, { status: 400 });
  // Connected CRMs get the call too (claimed once per call, separately from the email).
  if (c.serviceKey) after(() => syncCallToCrm(id).catch(() => 0));
  if (!c.smtp || !c.serviceKey) return Response.json({ sent: false, reason: "not_configured" }, { status: 202 });

  const db = adminDb();
  const since = new Date(Date.now() - 3 * 3_600_000).toISOString();
  const { data: claimed } = await db
    .from("calls")
    .update({ notified_at: new Date().toISOString() })
    .eq("id", id)
    .is("notified_at", null)
    .not("duration_seconds", "is", null)
    .gte("started_at", since)
    .select("id, organization_id, caller_e164, started_at, duration_seconds, summary, tags")
    .maybeSingle();
  if (!claimed) return Response.json({ sent: false }, { status: 202 });

  const org = claimed.organization_id as string;
  const [{ data: cfg }, { data: orgRow }, { data: members }] = await Promise.all([
    db.from("receptionist_configs").select("email_alerts, timezone, privacy_mode").eq("organization_id", org).maybeSingle(),
    db.from("organizations").select("name").eq("id", org).maybeSingle(),
    db.from("memberships").select("user_id").eq("organization_id", org).in("role", ["owner", "admin"]).limit(5),
  ]);
  if (cfg && cfg.email_alerts === false) return Response.json({ sent: false, reason: "off" }, { status: 202 });
  // "Only urgent and upset callers": other calls are marked handled and not emailed. Read on its own,
  // so before migration 0065 every call is emailed as before.
  let mode = "all";
  try {
    const { data: m } = await db.from("receptionist_configs").select("call_email_mode").eq("organization_id", org).maybeSingle();
    mode = String(m?.call_email_mode ?? "all");
  } catch {}
  if (!shouldEmailCall(mode, claimed.tags as string[] | null)) return Response.json({ sent: false, reason: "not_important" }, { status: 202 });

  const emails: string[] = [];
  for (const m of members ?? []) {
    const { data } = await db.auth.admin.getUserById(m.user_id as string);
    if (data.user?.email) emails.push(data.user.email);
  }
  let callerName: string | null = null;
  if (claimed.caller_e164) {
    const { data: who } = await db.from("callers").select("name").eq("organization_id", org).eq("e164", claimed.caller_e164).maybeSingle();
    callerName = (who?.name as string) || null;
  }
  // Read on its own: the email still goes if this column is not there yet.
  let reviewReason: string | null = null;
  try {
    const { data: r } = await db.from("calls").select("review_reason").eq("id", claimed.id).maybeSingle();
    reviewReason = (r?.review_reason as string) || null;
  } catch {}
  const mail = callEmail(
    {
      id: claimed.id as string,
      // Privacy mode: the email only says a call came in; details stay in the dashboard.
      caller: cfg?.privacy_mode ? null : claimed.caller_e164 ? formatPhone(claimed.caller_e164 as string) : null,
      callerName: cfg?.privacy_mode ? null : callerName,
      startedAt: claimed.started_at as string,
      seconds: claimed.duration_seconds as number | null,
      summary: cfg?.privacy_mode ? null : (claimed.summary as string | null),
      tags: claimed.tags as string[] | null,
      timeZone: (cfg?.timezone as string) || "UTC",
      reviewReason,
    },
    (orgRow?.name as string) || "Your business",
    c.siteUrl,
  );
  const sent = await sendMail(emails, mail);
  return Response.json({ sent }, { status: 202 });
}
