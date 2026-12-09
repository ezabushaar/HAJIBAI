import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/alexandria";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "./globals.css";
import type { Metadata } from "next";
import { config } from "@/lib/server/env";

export const metadata: Metadata = {
  title: { default: "HAJIB.AI, the voice receptionist for your business", template: "%s | HAJIB.AI" },
  description:
    "HAJIB.AI is the voice receptionist that answers your calls, understands what people need, and gives them an answer or takes a message for your team.",
  metadataBase: new URL(config().siteUrl),
  openGraph: { siteName: "HAJIB.AI", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white font-sans text-carbon antialiased">{children}</body>
    </html>
  );
}
