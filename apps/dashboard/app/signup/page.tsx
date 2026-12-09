import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string; method?: string; confirm?: string }> }) {
  const sp = await searchParams;
  const { locale } = await getT();
  return (
    <AuthCard mode="signup" method={sp.method === "link" ? "link" : "password"} sent={sp.sent === "1"} confirm={sp.confirm === "1"} error={sp.error} locale={locale} />
  );
}
