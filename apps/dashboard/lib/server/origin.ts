import "server-only";
import { headers } from "next/headers";
import { parseHosts, pickOrigin } from "@/lib/core/origin";
import { config } from "./env";

// The address this request came in on, when it is one of ours. See lib/core/origin.ts.
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  return pickOrigin(h.get("x-forwarded-host") ?? h.get("host"), config().siteUrl, parseHosts(process.env.SITE_HOSTS));
}
