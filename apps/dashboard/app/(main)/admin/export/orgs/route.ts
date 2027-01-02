import { ORG_CSV_HEADER, orgCsvRows } from "@/lib/core/admin-tools";
import { toCsv } from "@/lib/core/csv";
import { loadOrgRows, platformAdminRole } from "@/lib/server/admin";
import { loadCrmAccounts, loadOwnerEmails } from "@/lib/server/admin-tools";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Every organization as a spreadsheet, with its billing, health and CRM card. Platform admins only;
// anyone else gets the same "not found" as for the admin pages.
export async function GET() {
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!(await platformAdminRole(data.user?.email))) return new Response("Not found", { status: 404 });
  const [rows, crm, owners] = await Promise.all([loadOrgRows(30), loadCrmAccounts(), loadOwnerEmails()]);
  if (!rows.ok) return new Response(`Organizations could not be loaded: ${rows.reason}`, { status: 503 });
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
