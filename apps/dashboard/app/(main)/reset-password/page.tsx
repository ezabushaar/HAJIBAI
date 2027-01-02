import type { Metadata } from "next";
import { AuthCard } from "@/components/auth-card";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

// Reached from the emailed reset link, which signed the person in first (the proxy sends anyone
// without a session to the sign-in page).
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  const { locale } = await getT();
  return <AuthCard mode="reset" error={sp.error} locale={locale} />;
}
