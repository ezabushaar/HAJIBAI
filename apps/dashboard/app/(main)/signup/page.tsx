import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { isPlanKey } from "@/lib/core/plans";
import { getT } from "@/lib/i18n/server";
import { PLAN_NAMES } from "@/lib/site/claims";
import { INDUSTRY_NAMES } from "@/lib/site/nav";

export const metadata: Metadata = { title: "Start your free trial", alternates: { canonical: "/signup" } };

// The plan, industry and language chosen on the public site stay with the visitor through
// sign-up (shown on the form and kept when switching method). The plan is not charged or set:
// the trial has no plan, and the owner picks one when it ends.
export default async function SignupPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string; method?: string; confirm?: string; plan?: string; industry?: string; lang?: string }> }) {
  const sp = await searchParams;
  const { locale: cookieLocale } = await getT();
  const locale = sp.lang === "ar" ? "ar" : sp.lang === "en" ? "en" : cookieLocale;
  const plan = isPlanKey(sp.plan) ? sp.plan : undefined;
  const industry = sp.industry && INDUSTRY_NAMES.en[sp.industry] ? sp.industry : undefined;
  const planName = plan ? PLAN_NAMES[locale][["lite", "starter", "growth", "pro"].indexOf(plan)] : undefined;
  const query = [plan ? `plan=${plan}` : "", industry ? `industry=${industry}` : "", sp.lang === "ar" || sp.lang === "en" ? `lang=${sp.lang}` : ""].filter(Boolean).join("&");
  return (
    <AuthCard mode="signup" method={sp.method === "link" ? "link" : "password"} sent={sp.sent === "1"} confirm={sp.confirm === "1"} error={sp.error} locale={locale} intent={{ plan, planName, industry, query }} />
  );
}
