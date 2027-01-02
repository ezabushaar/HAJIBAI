import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { isPlanKey } from "@/lib/core/plans";
import { getT } from "@/lib/i18n/server";
import { PLAN_NAMES } from "@/lib/site/claims";
import { INDUSTRY_NAMES } from "@/lib/site/nav";

type SP = { sent?: string; error?: string; method?: string; confirm?: string; plan?: string; industry?: string; lang?: string };

// Sign-up and sign-in for both root layouts. /ar/signup and /ar/login render in the Arabic root
// layout, so the first paint is already lang=ar dir=rtl. The plan, industry and language chosen on
// the public site stay with the visitor. The plan is not charged or set: the trial has no plan.
export async function SignupView({ sp, locale: forced }: { sp: SP; locale?: "en" | "ar" }) {
  if (!forced && sp.lang === "ar") {
    const q = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "lang" && v) as Array<[string, string]>).toString();
    redirect(`/ar/signup${q ? `?${q}` : ""}`);
  }
  const { locale: cookieLocale } = await getT();
  const locale = forced ?? cookieLocale;
  const plan = isPlanKey(sp.plan) ? sp.plan : undefined;
  const industry = sp.industry && INDUSTRY_NAMES.en[sp.industry] ? sp.industry : undefined;
  const planName = plan ? PLAN_NAMES[locale][["lite", "starter", "growth", "pro"].indexOf(plan)] : undefined;
  const query = [plan ? `plan=${plan}` : "", industry ? `industry=${industry}` : ""].filter(Boolean).join("&");
  return <AuthCard mode="signup" method={sp.method === "link" ? "link" : "password"} sent={sp.sent === "1"} confirm={sp.confirm === "1"} error={sp.error} locale={locale} intent={{ plan, planName, industry, query }} base={forced === "ar" ? "/ar" : ""} />;
}

export async function LoginView({ sp, locale: forced }: { sp: SP; locale?: "en" | "ar" }) {
  const { locale: cookieLocale } = await getT();
  const locale = forced ?? cookieLocale;
  return <AuthCard mode="login" method={sp.method === "link" ? "link" : "password"} sent={sp.sent === "1"} error={sp.error} locale={locale} base={forced === "ar" ? "/ar" : ""} />;
}
