import { serverDbReady } from "@/lib/server/admin";
import { adminDb } from "@/lib/server/admin-db";

export const dynamic = "force-dynamic";

// For an uptime monitor. Says only whether the site can reach its database: no versions, no
// counts, no error text.
export async function GET() {
  let database = false;
  if (serverDbReady()) {
    try {
      const { error } = await adminDb().from("organizations").select("id", { head: true, count: "estimated" }).limit(1);
      database = !error;
    } catch {
      database = false;
    }
  }
  return Response.json({ ok: database }, { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
