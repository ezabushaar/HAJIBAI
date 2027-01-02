import { adminDb } from "@/lib/server/admin-db";
import { config } from "@/lib/server/env";
import { refreshRegistration } from "@/lib/server/text-registration";

export const maxDuration = 60;

// Daily: follow every filed texting registration (file the campaign once the brand is verified,
// then watch for carrier approval). Status checks cost nothing; filing was approved by an admin.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  if (!config().textingFeature) return Response.json({ checked: 0, reason: "on hold" });
  const { data } = await adminDb().from("text_registrations").select("organization_id").eq("status", "carrier_review").limit(100);
  let approved = 0;
  for (const r of data ?? []) if ((await refreshRegistration(String(r.organization_id))) === "approved") approved++;
  return Response.json({ checked: (data ?? []).length, approved });
}
