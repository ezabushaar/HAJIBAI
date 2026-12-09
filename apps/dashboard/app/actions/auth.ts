"use server";

import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/core/invites";
import { requestOrigin } from "@/lib/server/origin";
import { supabaseServer } from "@/lib/supabase/server";

// One action for sign-in and sign-up: the emailed link signs the person in and creates the
// account if it is new. The reply is the same either way, so it does not reveal who has an account.
export async function sendLink(formData: FormData) {
  // From a staff invitation page the link leads back to that invitation after signing in.
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const from = next ?? (formData.get("from") === "signup" ? "/signup" : "/login");
  const sep = from.includes("?") ? "&" : "?";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`${from}${sep}error=email`);
  const supabase = await supabaseServer();
  // The link returns to the address the visitor is on, so it works on every domain the site has.
  const site = await requestOrigin();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${site}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`,
      shouldCreateUser: true,
    },
  });
  if (error) redirect(`${from}${sep}error=${error.status === 429 ? "rate" : "failed"}`);
  redirect(`${from}${sep}sent=1`);
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}
