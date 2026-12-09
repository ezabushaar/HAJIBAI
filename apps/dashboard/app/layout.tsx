import "@fontsource-variable/readex-pro";
import "@fontsource/kalam/400.css";
import "@fontsource/aref-ruqaa/arabic-400.css";
import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Hajib AI receptionist", template: "%s | Hajib" },
  description:
    "An AI receptionist that answers your phone in Arabic and English, gives callers the answers you approved, and writes down every message.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
