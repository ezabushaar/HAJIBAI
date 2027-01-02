import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/alexandria";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "../globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  metadataBase: new URL((process.env.NEXT_PUBLIC_SITE_URL ?? "https://hajib.ai").replace(/\/$/, "")),
  applicationName: "HAJIB.AI",
  keywords: ["AI receptionist", "AI phone answering", "virtual receptionist", "Arabic AI receptionist", "restaurant phone orders", "موظف استقبال ذكاء اصطناعي"],
  openGraph: { siteName: "HAJIB.AI", type: "website", locale: "ar" },
  twitter: { card: "summary_large_image" },
  title: { default: "حاجب، موظف استقبال صوتي لعملك", template: "%s | HAJIB.AI" },
  description:
    "HAJIB.AI is the voice receptionist that answers your calls, understands what people need, and gives them an answer or takes a message for your team.",
};

export default function ArabicRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-white font-sans text-carbon antialiased">{children}</body>
    </html>
  );
}
