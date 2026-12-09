"use client";

import { useEffect } from "react";

// The root layout is shared with the public site and stays static, so it always says lang="en".
// Inside the dashboard this sets <html lang dir> to the chosen language, and puts it back when
// the dashboard is left. The dashboard's own wrapper also carries lang and dir, so the first
// paint is already right before this runs.
export function HtmlLang({ lang, dir }: { lang: string; dir: "ltr" | "rtl" }) {
  useEffect(() => {
    const html = document.documentElement;
    const before = { lang: html.lang, dir: html.dir };
    html.lang = lang;
    html.dir = dir;
    return () => {
      html.lang = before.lang;
      html.dir = before.dir;
    };
  }, [lang, dir]);
  return null;
}
