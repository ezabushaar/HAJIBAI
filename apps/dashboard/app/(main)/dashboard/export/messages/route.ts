import { toCsv } from "@/lib/core/csv";
import { featureOn } from "@/lib/server/platform";
import { currentOrg } from "@/lib/supabase/server";

// Messages as a spreadsheet. Row level security keeps it to the signed-in user's organization.
export async function GET() {
  const ctx = await currentOrg();
  if (!ctx?.org) return new Response("Not signed in", { status: 401 });
  if (!(await featureOn(ctx.supabase, ctx.org.id, "csv_export"))) return new Response("Export is turned off for this account.", { status: 403 });
  const { data } = await ctx.supabase
    .from("messages")
    .select("created_at, caller_name, callback_phone, callback_email, urgency, status, body")
    .order("created_at", { ascending: false })
    .limit(5000);
  const csv = toCsv(
    ["Received (UTC)", "Name", "Phone", "Email", "Urgency", "Status", "Message"],
    (data ?? []).map((m) => [m.created_at, m.caller_name, m.callback_phone, m.callback_email, m.urgency, m.status, m.body]),
  );
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="messages.csv"', "Cache-Control": "no-store" },
  });
}
