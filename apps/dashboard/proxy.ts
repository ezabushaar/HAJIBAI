import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { idleExpired, parseIdleMinutes } from "@/lib/core/log-safety";

// Admin pages sign a person out after this many minutes without loading an admin page.
const ADMIN_SEEN = "hj_admin_seen";

// Runs before the signed-in parts of the site. It refreshes the session cookie so people are not
// signed out after an hour, and sends visitors without a session to the sign-in page.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isAuthPage = path === "/login" || path === "/signup";
  if (!data.user && !isAuthPage) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    return NextResponse.redirect(login);
  }
  if (data.user && path.startsWith("/admin")) {
    const now = Date.now();
    if (idleExpired(request.cookies.get(ADMIN_SEEN)?.value, now, parseIdleMinutes(process.env.ADMIN_IDLE_MINUTES))) {
      await supabase.auth.signOut();
      const login = request.nextUrl.clone();
      login.pathname = "/login";
      login.search = "?error=idle";
      const out = NextResponse.redirect(login);
      response.cookies.getAll().forEach((c) => out.cookies.set(c));
      out.cookies.delete(ADMIN_SEEN);
      return out;
    }
    response.cookies.set(ADMIN_SEEN, String(now), { httpOnly: true, sameSite: "lax", secure: true, path: "/admin" });
  }
  if (data.user && isAuthPage) {
    const home = request.nextUrl.clone();
    home.pathname = "/dashboard";
    home.search = "";
    return NextResponse.redirect(home);
  }
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding/:path*", "/admin/:path*", "/login", "/signup"],
};
