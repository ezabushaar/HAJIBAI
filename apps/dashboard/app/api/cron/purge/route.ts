import { timingSafeEqual } from "node:crypto";
import { adminDb } from "@/lib/server/admin-db";
import { errorText, logError, logInfo } from "@/lib/server/log";

export const dynamic = "force-dynamic";

// The daily clean-up: calls and messages past each organization's retention setting, and accounts
// whose deletion was asked for more than 7 days ago. Vercel Cron calls it with the CRON_SECRET.
// Without CRON_SECRET set, it does nothing.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return new Response("Not set up", { status: 503 });
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return new Response("Not found", { status: 404 });
  try {
    const { data, error } = await adminDb().rpc("purge_old_data");
    if (error) throw new Error(error.message);
    await logInfo("purge done", { result: data });
    return Response.json({ ok: true, result: data });
  } catch (e) {
    await logError("purge failed", { error: errorText(e) });
    return Response.json({ ok: false }, { status: 500 });
  }
}
