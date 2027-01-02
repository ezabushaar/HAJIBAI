import "@fontsource-variable/geist";
import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Doorway } from "@/components/doorway";

export const metadata: Metadata = { title: "Page not found | HAJIB.AI" };

// One 404 for both root layouts (English and Arabic). A closed door, one way back.
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body className="min-h-screen bg-white font-sans text-carbon antialiased">
        <main className="flex min-h-[70vh] items-center justify-center bg-canvas px-4">
          <div className="max-w-md rounded-2xl border border-line bg-white p-8 text-center">
            <span className="mx-auto flex h-16 w-16 items-end justify-center rounded-2xl bg-canvas pb-2"><Doorway size={32} fill="#7D8F8C" bar="#F5F6F2" /></span>
            <h1 className="mt-5 text-xl font-semibold tracking-[-0.02em]">This page does not exist.</h1>
            <p className="mt-2 text-[15px] text-neutral-600" lang="ar" dir="rtl">هذه الصفحة غير موجودة.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/" className="inline-flex h-11 items-center rounded-xl bg-teal-500 px-5 text-[15px] font-semibold text-[#04201B] hover:bg-teal-400">Home</Link>
              <Link href="/ar" className="inline-flex h-11 items-center rounded-xl border border-line px-5 text-[15px] font-semibold" lang="ar">الرئيسية</Link>
            </div>
          </div>
        </main>
      </body>
    </html>
  );
}
