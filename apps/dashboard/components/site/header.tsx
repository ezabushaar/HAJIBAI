"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/brand-mark";
import { Icon } from "@/components/site/ui";
import { localePath, navGroups, otherPath, pricingLink, type Locale } from "@/lib/site/nav";

// One header for every public page. Menus open on click or keyboard, close on Escape or a click
// outside; no hover-only menus. On phones a full-width panel with accordions, trial button last.
const W = {
  en: { signIn: "Sign in", start: "Start free trial", lang: "العربية", langLabel: "Read this page in Arabic", menu: "Open menu", close: "Close menu", skip: "Skip to content", home: "HAJIB.AI home" },
  ar: { signIn: "تسجيل الدخول", start: "ابدأ التجربة المجانية", lang: "English", langLabel: "Read this page in English", menu: "افتح القائمة", close: "أغلق القائمة", skip: "انتقل إلى المحتوى", home: "الصفحة الرئيسية لحاجب" },
};

export function SiteHeader({ locale, path, dark = false, plan }: { locale: Locale; path: string; dark?: boolean; plan?: string }) {
  const w = W[locale];
  const groups = navGroups(locale);
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (mobile) { setMobile(false); menuBtn.current?.focus(); }
      setOpen(null);
    };
    const onClick = (e: MouseEvent) => { if (bar.current && !bar.current.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("click", onClick); };
  }, [mobile]);
  useEffect(() => { document.body.style.overflow = mobile ? "hidden" : ""; }, [mobile]);

  const onDark = dark && !scrolled && !mobile;
  const surface = onDark ? "bg-transparent text-white" : dark ? "bg-ink text-white border-b border-white/10" : "bg-white/95 text-ink border-b border-line backdrop-blur";
  const ring = dark ? "focus-visible:outline-teal-300" : "focus-visible:outline-teal-700";
  const f = `focus-visible:outline-2 focus-visible:outline-offset-2 ${ring}`;
  const muted = dark ? "text-white/80 hover:text-white" : "text-ink/75 hover:text-ink";
  const signup = `${locale === "ar" ? "/ar" : ""}/signup${plan ? `?plan=${plan}` : ""}`;

  return (
    <header className={`sticky top-0 z-50 transition-colors duration-200 ${surface}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-ink">{w.skip}</a>
      <div ref={bar} className="mx-auto flex h-16 max-w-[1240px] items-center gap-6 px-5 sm:px-8 lg:h-[72px] lg:px-12">
        <Link href={localePath(locale, "/")} aria-label={w.home} className={`rounded ${f}`}>
          <Wordmark className="h-[22px] w-auto lg:h-6" />
        </Link>
        <nav aria-label={locale === "en" ? "Main" : "الرئيسية"} className="hidden flex-1 items-center gap-1 lg:flex">
          {groups.map((g) => (
            <div key={g.key} className="relative">
              <button
                type="button"
                aria-expanded={open === g.key}
                aria-controls={`menu-${g.key}`}
                onClick={() => setOpen(open === g.key ? null : g.key)}
                className={`inline-flex h-11 items-center gap-1 rounded-lg px-3 text-[15px] font-medium ${muted} ${f}`}
              >
                {g.label}
                <Icon name="chevron" className={`h-4 w-4 transition-transform duration-150 ${open === g.key ? "rotate-180" : ""}`} />
              </button>
              {open === g.key ? (
                <div id={`menu-${g.key}`} className="absolute start-0 top-full mt-2 w-max max-w-[640px] rounded-2xl border border-line bg-white p-5 text-ink shadow-[0_12px_32px_rgba(10,26,31,.12)]">
                  <div className="flex gap-6">
                    {g.columns.map((c, i) => (
                      <div key={i} className="w-[240px]">
                        {c.title ? <p className="mb-2 px-2 text-[13px] font-semibold text-slate">{c.title}</p> : null}
                        <ul className="space-y-0.5">
                          {c.links.map((l) => (
                            <li key={l.href}>
                              <Link href={l.href} onClick={() => setOpen(null)} className={`flex gap-3 rounded-xl p-2 hover:bg-canvas ${f}`}>
                                {l.icon ? <span className="mt-0.5 text-teal-800"><Icon name={l.icon} /></span> : null}
                                <span>
                                  <span className="block text-[15px] font-semibold">{l.label}</span>
                                  {l.note ? <span className="block text-[13px] leading-snug text-slate">{l.note}</span> : null}
                                </span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  {g.all ? (
                    <Link href={g.all.href} onClick={() => setOpen(null)} className={`mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-semibold text-teal-800 ${f}`}>
                      {g.all.label} <Icon name="arrow" className="h-4 w-4 rtl:-scale-x-100" />
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </div>
          ))}
          <Link href={pricingLink(locale).href} className={`inline-flex h-11 items-center rounded-lg px-3 text-[15px] font-medium ${muted} ${f}`}>{pricingLink(locale).label}</Link>
        </nav>
        <div className="ms-auto hidden items-center gap-2 lg:flex">
          <Link href={otherPath(locale, path)} hrefLang={locale === "en" ? "ar" : "en"} aria-label={w.langLabel} className={`inline-flex h-11 items-center rounded-lg px-3 text-[15px] font-medium ${muted} ${f}`} lang={locale === "en" ? "ar" : "en"}>{w.lang}</Link>
          <Link href={locale === "ar" ? "/ar/login" : "/login"} className={`inline-flex h-11 items-center rounded-lg px-3 text-[15px] font-medium ${muted} ${f}`}>{w.signIn}</Link>
          <Link href={signup} className={`inline-flex h-11 items-center rounded-xl px-4 text-[15px] font-semibold ${dark ? "bg-teal-500 text-ink hover:bg-teal-400" : "bg-ink text-white hover:bg-ink-2"} ${f}`}>{w.start}</Link>
        </div>
        <button ref={menuBtn} type="button" aria-expanded={mobile} aria-controls="mobile-menu" aria-label={mobile ? w.close : w.menu} onClick={() => setMobile(!mobile)} className={`ms-auto inline-flex h-11 w-11 items-center justify-center rounded-lg lg:hidden ${f}`}>
          <Icon name={mobile ? "x" : "menu"} className="h-6 w-6" />
        </button>
      </div>
      {mobile ? (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-16 z-50 flex flex-col overflow-y-auto bg-white text-ink lg:hidden">
          <div className="flex-1 px-5 py-4">
            {groups.map((g) => (
              <details key={g.key} className="border-b border-line">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                  {g.label}<Icon name="chevron" className="h-5 w-5" />
                </summary>
                <ul className="pb-3">
                  {g.columns.flatMap((c) => c.links).map((l) => (
                    <li key={l.href}><Link href={l.href} onClick={() => setMobile(false)} className="flex min-h-11 items-center rounded-lg px-2 text-[16px]">{l.label}</Link></li>
                  ))}
                  {g.all ? <li><Link href={g.all.href} onClick={() => setMobile(false)} className="flex min-h-11 items-center px-2 text-[16px] font-semibold text-teal-800">{g.all.label}</Link></li> : null}
                </ul>
              </details>
            ))}
            <Link href={pricingLink(locale).href} onClick={() => setMobile(false)} className="flex min-h-14 items-center border-b border-line text-[17px] font-semibold">{pricingLink(locale).label}</Link>
            <Link href={otherPath(locale, path)} lang={locale === "en" ? "ar" : "en"} className="flex min-h-14 items-center border-b border-line text-[17px] font-semibold">{w.lang}</Link>
            <Link href={locale === "ar" ? "/ar/login" : "/login"} className="flex min-h-14 items-center text-[17px] font-semibold">{w.signIn}</Link>
          </div>
          <div className="border-t border-line p-5">
            <Link href={signup} className="flex min-h-[52px] items-center justify-center rounded-xl bg-ink text-[17px] font-semibold text-white">{w.start}</Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
