import { ORG_CSV_HEADER, orgCsvRows } from "@/lib/core/admin-tools";
import { toCsv } from "@/lib/core/csv";
import { adminGate, GATE_TEXT, loadOrgRows } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";
import { loadCrmAccounts, loadOwnerEmails } from "@/lib/server/admin-tools";

export const dynamic = "force-dynamic";

// Every organization as a spreadsheet, with its billing, health and CRM card. Platform admins only;
// anyone else gets the same "not found" as for the admin pages. Each download is logged and limited.
export async function GET() {
  const gate = await adminGate("export");
  if (!gate.ok) return new Response(GATE_TEXT[gate.code], { status: gate.code === "rate" ? 429 : 403 });
  const [rows, crm, owners] = await Promise.all([loadOrgRows(30), loadCrmAccounts(), loadOwnerEmails()]);
  if (!rows.ok) return new Response(`Organizations could not be loaded: ${rows.reason}`, { status: 503 });
  const { error } = await adminDb().rpc("admin_log", {
    p_org: null, p_action: "admin.orgs_exported", p_detail: { rows: rows.data.length }, p_actor: gate.user.id, p_note: "CSV download",
  });
  if (error) return new Response("The download was not made because the audit event could not be written.", { status: 503 });
  const csv = toCsv(ORG_CSV_HEADER, orgCsvRows(rows.data, crm.ok ? crm.data : new Map(), owners.ok ? owners.data : new Map()));
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="organizations-${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
