import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Runs before the signed-in parts of the site. It refreshes the session cookie so people are not
// signed out after an hour, and sends visitors without a session to the sign-in page.
export async function proxy(request: NextRequest) {
  // Sample-data mode on a laptop (lib/supabase/fake.ts): no session to refresh.
  if (process.env.HAJIB_FAKE_DATA === "1" && process.env.NODE_ENV !== "production") return NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.next({ request });

  // The page being opened, for the support session log (lib/server/support.ts).
  request.headers.set("x-hajib-path", request.nextUrl.pathname.slice(0, 300));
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
  const isAuthPage = path === "/login" || path === "/signup" || path === "/forgot" || path === "/ar/login" || path === "/ar/signup";
  if (!data.user && !isAuthPage) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    return NextResponse.redirect(login);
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
  matcher: ["/dashboard/:path*", "/onboarding/:path*", "/admin/:path*", "/login", "/signup", "/ar/login", "/ar/signup", "/forgot", "/reset-password"],
};
