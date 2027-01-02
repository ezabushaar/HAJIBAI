"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Doorway } from "@/components/doorway";
import { translator, type Locale } from "@/lib/i18n/messages";

// Page error (design v6): says plainly that nothing was changed, offers to try again, and gives a
// way home. The digest is shown so support can find the error in the logs.
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // The page that failed may not have rendered, so the language is read from <html lang>, which
  // the dashboard layout sets.
  const [locale, setLocale] = useState<Locale>("en");
  useEffect(() => setLocale(document.documentElement.lang === "ar" ? "ar" : "en"), []);
  const t = translator(locale);
  return (
    <div role="alert" className="hj-pop mx-auto max-w-lg rounded-2xl border border-line bg-white p-8 text-center">
      <span className="mx-auto flex h-16 w-16 items-end justify-center rounded-2xl bg-canvas pb-2">
        <Doorway size={32} fill="#7D8F8C" bar="#F5F6F2" />
      </span>
      <h1 className="mt-5 text-xl font-semibold tracking-[-0.02em]">{t("pageError.title")}</h1>
      <p className="mt-2 text-[15px] text-neutral-600">{t("pageError.body")}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button onClick={reset} className="inline-flex h-11 items-center rounded-xl bg-teal-500 px-5 text-[15px] font-semibold text-[#04201B] hover:bg-teal-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
          {t("pageError.retry")}
        </button>
        <Link href="/dashboard" className="inline-flex h-11 items-center rounded-xl border border-line bg-white px-5 text-[15px] font-semibold text-ink hover:border-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
          {t("pageError.home")}
        </Link>
      </div>
      {error.digest ? <p className="mt-5 text-xs text-neutral-600">{t("pageError.ref", { ref: error.digest })}</p> : null}
    </div>
  );
}
