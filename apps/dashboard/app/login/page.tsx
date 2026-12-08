import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

async function sendLink(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim();
  if (!email) redirect("/login?error=missing");
  const supabase = await supabaseServer();
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback`, shouldCreateUser: false },
  });
  redirect(error ? "/login?error=failed" : "/login?sent=1");
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="mx-auto mt-24 max-w-sm rounded-xl border border-stone-200 bg-white p-6">
      <h1 className="text-xl font-semibold">HAJIB AI</h1>
      <p className="mt-1 text-sm text-stone-600">Sign in with a link sent to your email.</p>
      {sp.sent ? (
        <p className="mt-4 rounded bg-emerald-50 p-3 text-sm text-emerald-800">Check your email for the sign-in link.</p>
      ) : (
        <form action={sendLink} className="mt-4 space-y-3">
          <input name="email" type="email" required placeholder="you@example.com" className="w-full rounded border border-stone-300 px-3 py-2" />
          <button className="w-full rounded bg-stone-900 px-3 py-2 text-white">Send sign-in link</button>
        </form>
      )}
      {sp.error ? <p className="mt-3 text-sm text-red-700">Could not send a link. Accounts are created by HAJIB staff for now.</p> : null}
    </main>
  );
}
