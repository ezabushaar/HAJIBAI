"use server";

import { redirect } from "next/navigation";
import { hashInviteToken, mayCreateAccount, safeNextPath, tokenFromNextPath } from "@/lib/core/invites";
import { passwordProblem } from "@/lib/core/password";
import { toE164 } from "@/lib/core/phone";
import { requestOrigin } from "@/lib/server/origin";
import { publicSettings } from "@/lib/server/platform";
import { inviteByTokenHash } from "@/lib/server/team";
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
  const signingUp = formData.get("from") === "signup" && !next;
  const details = signingUp ? signupDetails(formData) : null;
  if (signingUp && !details) redirect(`${from}${sep}error=details`);
  const supabase = await supabaseServer();
  // While staff have closed signups, only people who already have an account get a link. The reply
  // stays the same, so it still does not reveal who has an account.
  // An invited staff member may still create an account, but only with the email the invitation names.
  const { signupsOpen } = await publicSettings(supabase);
  const inviteHash = signupsOpen ? null : hashInviteToken(tokenFromNextPath(next));
  const shouldCreateUser = mayCreateAccount(signupsOpen, inviteHash ? await inviteByTokenHash(inviteHash, email) : null);
  // The link returns to the address the visitor is on, so it works on every domain the site has.
  const site = await requestOrigin();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${site}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ""}`,
      shouldCreateUser,
      ...(details ? { data: details } : {}),
    },
  });
  if (error) redirect(`${from}${sep}error=${error.status === 429 ? "rate" : "failed"}`);
  redirect(`${from}${sep}sent=1`);
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Business name and mobile typed on the sign-up page, kept with the new account and used to fill in
// setup. Null when either is missing or not a US phone number.
function signupDetails(formData: FormData): { business_name: string; phone: string } | null {
  const business_name = String(formData.get("business_name") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const phone = toE164(String(formData.get("phone") ?? ""));
  return business_name.length >= 2 && phone ? { business_name, phone } : null;
}
const cleanEmail = (formData: FormData) => String(formData.get("email") ?? "").trim().toLowerCase();

// Sign in with email and password. The error never says which of the two was wrong.
export async function signInWithPassword(formData: FormData) {
  const email = cleanEmail(formData);
  const password = String(formData.get("password") ?? "");
  if (!EMAIL.test(email) || !password) redirect("/login?error=credentials");
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const code = (error as { code?: string }).code;
    if (code === "email_not_confirmed") redirect("/login?error=unconfirmed");
    if (error.status === 429) redirect("/login?error=rate");
    redirect("/login?error=credentials");
  }
  redirect("/dashboard");
}

// Create an account with email and password. Supabase emails a confirmation link first, unless
// confirmation is switched off in the project, in which case the person is signed in at once.
export async function signUpWithPassword(formData: FormData) {
  const email = cleanEmail(formData);
  const password = String(formData.get("password") ?? "");
  if (!EMAIL.test(email) || email.length > 254) redirect("/signup?error=email");
  const details = signupDetails(formData);
  if (!details) redirect("/signup?error=details");
  const problem = passwordProblem(password);
  if (problem) redirect(`/signup?error=${problem}`);
  const supabase = await supabaseServer();
  const { signupsOpen } = await publicSettings(supabase);
  if (!signupsOpen) redirect("/signup?error=closed");
  const site = await requestOrigin();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${site}/auth/callback`, data: details } });
  if (error) {
    const code = (error as { code?: string }).code;
    if (code === "weak_password") redirect("/signup?error=weak");
    if (error.status === 429) redirect("/signup?error=rate");
    redirect("/signup?error=failed");
  }
  if (data.session) redirect("/onboarding");
  // Same reply whether or not the address already had an account.
  redirect("/signup?confirm=1");
}

// "Forgot password": a link that signs the person in and opens the page to choose a new one.
// The reply is the same whether or not the address has an account.
export async function sendPasswordReset(formData: FormData) {
  const email = cleanEmail(formData);
  if (!EMAIL.test(email)) redirect("/forgot?error=email");
  const supabase = await supabaseServer();
  const site = await requestOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${site}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
  });
  if (error?.status === 429) redirect("/forgot?error=rate");
  redirect("/forgot?sent=1");
}

// Set a new password for the signed-in person: after a reset link, or from their account page.
export async function setPassword(formData: FormData) {
  const from = formData.get("from") === "account" ? "/dashboard/account" : "/reset-password";
  const password = String(formData.get("password") ?? "");
  const again = String(formData.get("again") ?? "");
  if (password !== again) redirect(`${from}?error=mismatch`);
  const problem = passwordProblem(password);
  if (problem) redirect(`${from}?error=${problem}`);
  const supabase = await supabaseServer();
  const { data: who } = await supabase.auth.getUser();
  if (!who.user) redirect("/login?error=link");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const code = (error as { code?: string }).code;
    if (code === "weak_password") redirect(`${from}?error=weak`);
    if (code === "same_password") redirect(`${from}?error=same`);
    if (code === "reauthentication_needed") redirect(`${from}?error=reauth`);
    redirect(`${from}?error=failed`);
  }
  redirect("/dashboard/account?saved=password");
}

// "Continue with Google". Works once the Google provider is switched on in Supabase (Ez's step)
// and GOOGLE_SIGN_IN=on is set in Vercel; until then the button is not shown.
export async function signInWithGoogle(formData: FormData) {
  const from = formData.get("from") === "signup" ? "/signup" : "/login";
  if (process.env.GOOGLE_SIGN_IN !== "on") redirect(`${from}?error=failed`);
  const supabase = await supabaseServer();
  const site = await requestOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${site}/auth/callback`, queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) redirect(`${from}?error=failed`);
  redirect(data.url);
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}
