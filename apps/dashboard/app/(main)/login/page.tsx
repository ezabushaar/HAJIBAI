import type { Metadata } from "next";
import { LoginView } from "@/components/auth-pages";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return <LoginView sp={await searchParams} />;
}
