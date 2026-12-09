import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { btn, link } from "@/components/ui";
import { INDUSTRIES, INDUSTRY_CHROME, INDUSTRY_COPY, type Industry } from "@/lib/industry-copy";
import type { Locale } from "@/lib/landing-copy";

export const industryHref = (locale: Locale, slug: Industry) => (locale === "ar" ? `/ar/for/${slug}` : `/for/${slug}`);

// One page per kind of business, in the landing page's style.
export function IndustryPage({ locale, slug }: { locale: Locale; slug: Industry }) {
  const t = INDUSTRY_COPY[locale][slug];
  const chrome = INDUSTRY_CHROME[locale];
  const ar = locale === "ar";
  const wrap = "mx-auto max-w-4xl px-6";
  const h1 = ar
    ? "font-display-ar font-bold leading-[1.3] text-[clamp(2rem,4.6vw,3.25rem)]"
    : "font-semibold leading-[1.05] tracking-[-0.04em] text-[clamp(2.25rem,5vw,3.5rem)]";
  const h2 = ar ? "font-display-ar text-2xl font-bold" : "text-2xl font-semibold tracking-[-0.02em]";
  const over = ar ? "text-sm font-medium text-neutral-600" : "font-mono text-[11px] uppercase tracking-[0.08em] text-neutral-600";
  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"}>
      <header className={`${wrap} flex items-center justify-between gap-4 py-5`}>
        <Link href={ar ? "/ar" : "/"} aria-label="HAJIB.AI"><Wordmark /></Link>
        <nav className="flex items-center gap-5 text-sm text-neutral-600">
          <Link href={industryHref(ar ? "en" : "ar", slug)} lang={ar ? "en" : "ar"} className="hover:text-carbon">{chrome.other}</Link>
          <Link href="/login" className="hidden font-medium text-carbon sm:inline">{chrome.signIn}</Link>
          <Link href="/signup" className={`${btn} h-9`}>{chrome.start}</Link>
        </nav>
      </header>
      <main className={`${wrap} pb-24 pt-10`}>
        <p className={over}>{t.name}</p>
        <h1 className={`mt-4 ${h1}`}>{t.title}</h1>
        <p className="mt-6 max-w-2xl text-lg text-neutral-600">{t.intro}</p>
        <Link href="/signup" className={`${btn} mt-8`}>{t.cta}</Link>

        <section className="mt-16 border-t border-neutral-200 pt-10">
          <h2 className={h2}>{t.asksTitle}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {t.asks.map((ask) => (
              <li key={ask} dir="auto" className="rounded-lg border border-neutral-200 bg-cloud px-4 py-3">{ask}</li>
            ))}
          </ul>
        </section>

        <section className="mt-14 border-t border-neutral-200 pt-10">
          <h2 className={h2}>{t.doesTitle}</h2>
          <dl className="mt-6 grid gap-8 sm:grid-cols-2">
            {t.does.map(([name, text]) => (
              <div key={name}>
                <dt className="font-semibold">{name}</dt>
                <dd className="mt-1.5 text-neutral-600">{text}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-14 border-t border-neutral-200 pt-10">
          <h2 className={h2}>{t.careTitle}</h2>
          <ul className="mt-6 space-y-3 text-neutral-600">
            {t.care.map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-carbon" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14 border-t border-neutral-200 pt-10">
          <h2 className={h2}>{chrome.more}</h2>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
            {INDUSTRIES.filter((s) => s !== slug).map((s) => (
              <li key={s}><Link href={industryHref(locale, s)} className={link}>{INDUSTRY_COPY[locale][s].name}</Link></li>
            ))}
          </ul>
          <Link href={ar ? "/ar" : "/"} className={`${link} mt-8 inline-block text-sm`}>{t.back}</Link>
        </section>
      </main>
    </div>
  );
}
