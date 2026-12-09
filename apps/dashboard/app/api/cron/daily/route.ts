import { digestEmail } from "@/lib/core/notify-prefs";
import { adminDb } from "@/lib/server/admin-db";
import { cronAllowed } from "@/lib/server/cron";
import { config } from "@/lib/server/env";
import { beat } from "@/lib/server/heartbeat";
import { sendMail } from "@/lib/server/mailer";
import { errorText, logError, logInfo } from "@/lib/server/log";
import { readWebsite } from "@/lib/server/site-fetch";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Websites read per run. Each is read once a week, so this covers 21 a week; more wait a day.
const SITES_PER_RUN = 3;
// Digest emails per run.
const DIGESTS_PER_RUN = 100;

type DigestRow = { organization_id: string; user_id: string; org_name: string; calls: number; urgent: number; new_messages: number };

// The daily job, called by Vercel Cron with the CRON_SECRET:
// 1. Clean-up: calls and messages past each organization's retention setting, and accounts whose
//    deletion was asked for more than 7 days ago.
// 2. Websites: read again any website source last read over a week ago. Unchanged text stays
//    approved; new or changed text waits for the owner.
// 3. Digests: one short email a day to each person who turned it on.
export async function GET(request: Request) {
  const allowed = cronAllowed(request);
  if (allowed === "not_set_up") return new Response("Not set up", { status: 503 });
  if (allowed === "denied") return new Response("Not found", { status: 404 });
  const db = adminDb();
  let ok = true;
  let purged: unknown = null;
  try {
    const { data, error } = await db.rpc("purge_old_data");
    if (error) throw new Error(error.message);
    purged = data;
    await logInfo("purge done", { result: data });
  } catch (e) {
    ok = false;
    await logError("purge failed", { error: errorText(e) });
  }

  const sites = { checked: 0, changed: 0, failed: 0 };
  try {
    const { data: due, error } = await db.rpc("websites_due", { p_limit: SITES_PER_RUN });
    if (error) throw new Error(error.message);
    for (const site of (due ?? []) as { id: string; url: string }[]) {
      sites.checked += 1;
      const result = await readWebsite(site.url);
      if (!result.ok) {
        sites.failed += 1;
        await db.rpc("website_check_failed", { p_source: site.id, p_problem: result.problem });
        continue;
      }
      const { data: change, error: saveError } = await db.rpc("refresh_website_source", {
        p_source: site.id,
        p_title: result.title,
        p_items: result.pieces,
      });
      if (saveError) {
        sites.failed += 1;
        await logError("website refresh failed", { error: saveError.message });
      } else if ((change as { added?: number; removed?: number })?.added || (change as { removed?: number })?.removed) {
        sites.changed += 1;
      }
    }
    await logInfo("website refresh done", sites);
  } catch (e) {
    ok = false;
    await logError("website refresh failed", { error: errorText(e) });
  }
  // 3. Daily digests for the people who asked for one. Counts come from the database.
  const digests = { sent: 0, failed: 0 };
  try {
    const { data: due, error } = await db.rpc("digests_due", { p_limit: DIGESTS_PER_RUN });
    if (error) throw new Error(error.message);
    const site = config().siteUrl;
    for (const row of (due ?? []) as DigestRow[]) {
      const { data: user } = await db.auth.admin.getUserById(row.user_id);
      const email = user.user?.email;
      const sent = email
        ? await sendMail([email], digestEmail({ orgName: row.org_name, calls: row.calls, urgent: row.urgent, newMessages: row.new_messages }, site))
        : false;
      if (sent) digests.sent += 1;
      else digests.failed += 1;
      // Marked either way, so one bad address is not retried all day.
      await db.from("notification_prefs").update({ digest_sent_on: new Date().toISOString().slice(0, 10) })
        .eq("organization_id", row.organization_id).eq("user_id", row.user_id);
    }
    await logInfo("digests done", digests);
  } catch (e) {
    ok = false;
    await logError("digests failed", { error: errorText(e) });
  }
  await beat("daily_job", ok, ok ? undefined : "one or more steps failed; see the logs");
  return Response.json({ ok, purged, sites, digests }, { status: ok ? 200 : 500 });
}
