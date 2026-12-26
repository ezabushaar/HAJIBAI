import { cookies } from "next/headers";
import { exchangeCode, type Provider } from "@/lib/core/calendar";
import { adminDb } from "@/lib/server/admin-db";
import { oauthApp, redirectUri, sealToken } from "@/lib/server/calendar";
import { config } from "@/lib/server/env";
import { canManage, currentOrg } from "@/lib/supabase/server";

const BOOKING = "/dashboard/settings/booking";

// The calendar provider sends the owner back here with a one-time code. The refresh token is
// encrypted before it is stored and never reaches the browser.
export async function GET(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const site = config().siteUrl;
  const back = (q: string) => Response.redirect(`${site}${BOOKING}?${q}`, 303);
  const url = new URL(req.url);
  const jar = await cookies();
  const saved = jar.get("hajib_cal_state")?.value ?? "";
  jar.delete({ name: "hajib_cal_state", path: "/api/calendar" });
  const [state, orgId, savedProvider] = saved.split(".");
  if (!state || state !== url.searchParams.get("state") || savedProvider !== provider) return back("error=calendar");
  if (url.searchParams.get("error")) return back("error=calendar_denied");
  const code = url.searchParams.get("code");
  const app = oauthApp(provider as Provider);
  if (!code || !app) return back("error=calendar");
  const ctx = await currentOrg();
  if (!ctx?.org || ctx.org.id !== orgId || !canManage(ctx.org.role)) return back("error=role");
  try {
    const { refreshToken, email } = await exchangeCode(provider as Provider, app, fetch, code, redirectUri(provider as Provider));
    const { error } = await adminDb()
      .from("calendar_connections")
      .upsert({
        organization_id: orgId,
        provider,
        account_email: email,
        calendar_id: "primary",
        refresh_token_enc: sealToken(refreshToken),
        connected_by: ctx.user.id,
        connected_at: new Date().toISOString(),
        last_error: null,
      });
    if (error) return back("error=failed");
  } catch {
    return back("error=calendar");
  }
  return back("saved=calendar");
}
