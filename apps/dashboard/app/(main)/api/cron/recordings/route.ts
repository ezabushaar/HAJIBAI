import { adminDb } from "@/lib/server/admin-db";

export const maxDuration = 60;

// Deletes call recordings, transcripts and summaries older than each organization's keep periods. Daily.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const db = adminDb();
  // Every organization, in pages of 1,000 (a recording made before recording was turned off still expires).
  const cfgs: Array<{ organization_id: string; recording_days: number | null; transcript_days: number | null }> = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db
      .from("receptionist_configs")
      .select("organization_id, recording_days, transcript_days")
      .order("organization_id")
      .range(from, from + 999);
    cfgs.push(...((data ?? []) as typeof cfgs));
    if (!data || data.length < 1000) break;
  }
  // Transcripts and summaries, for organizations that set a keep period (privacy mode).
  let cleared = 0;
  for (const c of cfgs) {
    if (!c.transcript_days) continue;
    const before = new Date(Date.now() - Number(c.transcript_days) * 86_400_000).toISOString();
    const { data: done } = await db
      .from("calls")
      .update({ transcript: null, summary: null })
      .eq("organization_id", c.organization_id)
      .lt("started_at", before)
      .or("transcript.not.is.null,summary.not.is.null")
      .select("id");
    cleared += done?.length ?? 0;
  }
  let removed = 0;
  for (const c of cfgs) {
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
  return Response.json({ removed, cleared });
}
