import { toCsv } from "@/lib/core/csv";
import { currentOrg } from "@/lib/supabase/server";

// Calls as a spreadsheet. Row level security keeps it to the signed-in user's organization.
export async function GET() {
  const ctx = await currentOrg();
  if (!ctx?.org) return new Response("Not signed in", { status: 401 });
  const { data } = await ctx.supabase
    .from("calls")
    .select("started_at, caller_e164, duration_seconds, tags, ended_reason, summary")
    .order("started_at", { ascending: false })
    .limit(5000);
  const csv = toCsv(
    ["Started (UTC)", "Caller", "Seconds", "Tags", "Ended", "Summary"],
    (data ?? []).map((c) => [c.started_at, c.caller_e164, c.duration_seconds, c.tags, c.ended_reason, c.summary]),
  );
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="calls.csv"', "Cache-Control": "no-store" },
  });
}
