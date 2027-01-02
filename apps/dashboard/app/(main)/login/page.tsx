import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string; method?: string }> }) {
  const sp = await searchParams;
  const { locale } = await getT();
  return <AuthCard mode="login" method={sp.method === "link" ? "link" : "password"} sent={sp.sent === "1"} error={sp.error} locale={locale} />;
}
