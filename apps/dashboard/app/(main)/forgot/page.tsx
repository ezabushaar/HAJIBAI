import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false } };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const sp = await searchParams;
  const { locale } = await getT();
  return <AuthCard mode="forgot" sent={sp.sent === "1"} error={sp.error} locale={locale} />;
}
