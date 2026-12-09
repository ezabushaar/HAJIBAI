import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/core/invites";
import { supabaseServer } from "@/lib/supabase/server";

const OTP_TYPES = new Set(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

// The emailed link lands here. Both link formats Supabase can send are handled. A staff invitation
// link carries next=/invite?token=..., the only place besides the dashboard it may lead.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const supabase = await supabaseServer();
  const home = `${origin}${safeNextPath(searchParams.get("next")) ?? "/dashboard"}`;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(home);
  } else if (tokenHash && type && OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType });
    if (!error) return NextResponse.redirect(home);
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}
