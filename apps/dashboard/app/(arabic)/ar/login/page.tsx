import type { Metadata } from "next";
import { LoginView } from "@/components/auth-pages";

export const metadata: Metadata = { title: "تسجيل الدخول", robots: { index: false } };

export default async function LoginArabic({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <LoginView sp={await searchParams} locale="ar" />;
}
