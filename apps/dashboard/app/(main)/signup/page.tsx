import type { Metadata } from "next";
import { SignupView } from "@/components/auth-pages";

export const metadata: Metadata = { title: "Try Hajib free", alternates: { canonical: "/signup", languages: { en: "/signup", ar: "/ar/signup" } } };

export default async function SignupPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <SignupView sp={await searchParams} />;
}
