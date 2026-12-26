import { adminDb } from "@/lib/server/admin-db";

export const maxDuration = 60;

// Deletes call recordings older than each organization's keep period (recording_days). Daily.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const db = adminDb();
  const { data: cfgs } = await db.from("receptionist_configs").select("organization_id, recording_days");
  let removed = 0;
  for (const c of cfgs ?? []) {
    const before = new Date(Date.now() - Number(c.recording_days ?? 30) * 86_400_000).toISOString();
    const { data: old } = await db
      .from("calls")
      .select("id, recording_path")
      .eq("organization_id", c.organization_id)
      .not("recording_path", "is", null)
      .lt("started_at", before)
      .limit(200);
    const paths = (old ?? []).map((r) => String(r.recording_path));
    if (!paths.length) continue;
    await db.storage.from("recordings").remove(paths);
    await db.from("calls").update({ recording_path: null }).in("id", (old ?? []).map((r) => r.id));
    removed += paths.length;
  }
  return Response.json({ removed });
}
