import { parseRate, USAGE_CSV_HEADER, usageCsvRows } from "@/lib/core/admin-tools";
import { toCsv } from "@/lib/core/csv";
import { adminGate, GATE_TEXT, loadOrgRows } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";

export const dynamic = "force-dynamic";

// Calls and minutes per organization over the last 30 days. Counts only: no caller numbers,
// names or what was said. Cost appears only when VOICE_COST_PER_MINUTE_USD is set.
export async function GET() {
  const gate = await adminGate("export");
  if (!gate.ok) return new Response(GATE_TEXT[gate.code], { status: gate.code === "rate" ? 429 : 403 });
  const rows = await loadOrgRows(30);
  if (!rows.ok) return new Response(`Organizations could not be loaded: ${rows.reason}`, { status: 503 });
  const { error } = await adminDb().rpc("admin_log", {
    p_org: null, p_action: "admin.usage_exported", p_detail: { rows: rows.data.length }, p_actor: gate.user.id, p_note: "CSV download",
  });
  if (error) return new Response("The download was not made because the audit event could not be written.", { status: 503 });
  const csv = toCsv(USAGE_CSV_HEADER, usageCsvRows(rows.data, parseRate(process.env.VOICE_COST_PER_MINUTE_USD)));
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="usage-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
