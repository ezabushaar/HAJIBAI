import type { Metadata } from "next";
import { SignupView } from "@/components/auth-pages";

export const metadata: Metadata = { title: "جرّب حاجب مجانًا", alternates: { canonical: "/ar/signup", languages: { en: "/signup", ar: "/ar/signup" } } };

export default async function SignupArabic({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <SignupView sp={await searchParams} locale="ar" />;
}
