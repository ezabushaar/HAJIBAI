import { sendSummaries } from "@/lib/server/summaries";

export const maxDuration = 60;

// The weekly summary, Monday mornings. Runs on the same two times as the morning briefing and only
// sends on Monday, local time. Claimed per organization per week: never sent twice.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  return Response.json(await sendSummaries("weekly"));
}
