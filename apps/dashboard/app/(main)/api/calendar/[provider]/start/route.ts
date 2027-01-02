import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { authorizeUrl, type Provider } from "@/lib/core/calendar";
import { oauthApp, redirectUri } from "@/lib/server/calendar";
import { config } from "@/lib/server/env";
import { canManage, currentOrg } from "@/lib/supabase/server";

const BOOKING = "/dashboard/settings/booking";

// Connect a calendar: owners and admins only. A one-time state value in a short-lived cookie ties
// the provider's answer back to this browser and organization.
export async function GET(_req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const site = config().siteUrl;
  if (provider !== "google" && provider !== "microsoft") return Response.redirect(`${site}${BOOKING}?error=calendar`, 303);
  const ctx = await currentOrg();
  if (!ctx?.org) return Response.redirect(`${site}/login`, 303);
  if (!canManage(ctx.org.role)) return Response.redirect(`${site}${BOOKING}?error=role`, 303);
  const app = oauthApp(provider as Provider);
  if (!app) return Response.redirect(`${site}${BOOKING}?error=calendar_app`, 303);
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("hajib_cal_state", `${state}.${ctx.org.id}.${provider}`, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/api/calendar",
  });
  return Response.redirect(authorizeUrl(provider as Provider, app, redirectUri(provider as Provider), state), 303);
}
