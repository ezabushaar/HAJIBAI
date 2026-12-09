"use client";

import { useEffect, useState } from "react";
import { translator, type Locale } from "@/lib/i18n/messages";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  // The page that failed may not have rendered, so the language is read from <html lang>, which
  // the dashboard layout sets.
  const [locale, setLocale] = useState<Locale>("en");
  useEffect(() => setLocale(document.documentElement.lang === "ar" ? "ar" : "en"), []);
  const t = translator(locale);
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6">
      <h1 className="text-lg font-semibold">{t("pageError.title")}</h1>
      <p className="mt-2 text-sm text-neutral-600">{t("pageError.body")}</p>
      <button onClick={reset} className="mt-4 rounded-md bg-carbon px-4 py-2 text-sm font-medium text-white hover:bg-graphite">{t("pageError.retry")}</button>
    </div>
  );
}
