import { sendSummaries } from "@/lib/server/summaries";

export const maxDuration = 60;

// The morning briefing. Vercel runs this twice a day (13:00 and 16:00 UTC), so every US time zone
// gets it after 7 in the morning. Claimed per organization per day: never sent twice.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json(await sendSummaries("daily"));
}
