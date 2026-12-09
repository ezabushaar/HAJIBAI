import { callEmail } from "@/lib/core/call-email";
import { wantsCallEmail } from "@/lib/core/notify-prefs";
import { formatPhone } from "@/lib/core/phone";
import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { sendMail } from "@/lib/server/mailer";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The voice agent calls this when a call ends, with only the call's id. Nothing in the request is
// trusted beyond that id: the call is looked up here, must have just finished, and is claimed in
// one update so it is emailed at most once. The email goes only to that organization's members who
// chose to get it (owners and admins by default). Anyone who somehow had a call id could at most cause that one email to be sent once.
export async function POST(req: Request) {
  const c = config();
  if (!c.smtp || !c.serviceKey) return Response.json({ sent: false, reason: "not_configured" }, { status: 202 });
  let id = "";
  try {
    const body = await req.json();
    id = String(body?.call_id ?? "");
  } catch {}
  if (!ID.test(id)) return Response.json({ error: "bad_request" }, { status: 400 });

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
  const [{ data: cfg }, { data: orgRow }, { data: members }, { data: prefs }] = await Promise.all([
    db.from("receptionist_configs").select("email_alerts, timezone").eq("organization_id", org).maybeSingle(),
    db.from("organizations").select("name").eq("id", org).maybeSingle(),
    db.from("memberships").select("user_id, role").eq("organization_id", org).limit(25),
    db.from("notification_prefs").select("user_id, call_email").eq("organization_id", org),
  ]);
  if (cfg && cfg.email_alerts === false) return Response.json({ sent: false, reason: "off" }, { status: 202 });

  // Each person's own choice; with none saved, owners and admins get every call.
  const urgent = ((claimed.tags as string[] | null) ?? []).includes("urgent");
  const choice = new Map((prefs ?? []).map((p) => [p.user_id as string, p.call_email as string]));
  const emails: string[] = [];
  for (const m of (members ?? []).filter((m) => wantsCallEmail(m.role as string, choice.get(m.user_id as string), urgent)).slice(0, 10)) {
    const { data } = await db.auth.admin.getUserById(m.user_id as string);
    if (data.user?.email) emails.push(data.user.email);
  }
  let callerName: string | null = null;
  if (claimed.caller_e164) {
    const { data: who } = await db.from("callers").select("name").eq("organization_id", org).eq("e164", claimed.caller_e164).maybeSingle();
    callerName = (who?.name as string) || null;
  }
  const mail = callEmail(
    {
      id: claimed.id as string,
      caller: claimed.caller_e164 ? formatPhone(claimed.caller_e164 as string) : null,
      callerName,
      startedAt: claimed.started_at as string,
      seconds: claimed.duration_seconds as number | null,
      summary: claimed.summary as string | null,
      tags: claimed.tags as string[] | null,
      timeZone: (cfg?.timezone as string) || "UTC",
    },
    (orgRow?.name as string) || "Your business",
    c.siteUrl,
  );
  const sent = await sendMail(emails, mail);
  return Response.json({ sent }, { status: 202 });
}
