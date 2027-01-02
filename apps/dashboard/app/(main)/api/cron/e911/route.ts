import { adminDb } from "@/lib/server/admin-db";
import { e911ProvisioningOn, syncNumberE911 } from "@/lib/server/phone";

export const maxDuration = 60;

// Moves each number's 911 address at the carrier one step along (remove the old, add the new,
// confirm it registered). Runs daily as a sweep; the phone also nudges its own number along each time it opens; does nothing until E911_PROVISIONING=1.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!e911ProvisioningOn()) return Response.json({ synced: 0, reason: "off" });
  const { data } = await adminDb()
    .from("phone_numbers")
    .select("organization_id, e164")
    .not("e911_location_id", "is", null)
    .neq("e911_status", "registered")
    .limit(40);
  const results: string[] = [];
  for (const n of data ?? []) results.push(await syncNumberE911(n.organization_id as string, n.e164 as string));
  return Response.json({ synced: results.length, results });
}
