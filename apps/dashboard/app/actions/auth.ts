"use server";

import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

// One action for sign-in and sign-up: the emailed link signs the person in and creates the
// account if it is new. The reply is the same either way, so it does not reveal who has an account.
export async function sendLink(formData: FormData) {
  const from = formData.get("from") === "signup" ? "/signup" : "/login";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`${from}?error=email`);
  const supabase = await supabaseServer();
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${site}/auth/callback`, shouldCreateUser: true },
  });
  if (error) redirect(`${from}?error=${error.status === 429 ? "rate" : "failed"}`);
  redirect(`${from}?sent=1`);
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}
