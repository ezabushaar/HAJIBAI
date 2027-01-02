import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { COMPANY, SUPPORT_EMAIL } from "@/lib/site/claims";
import { footerColumns, otherPath, type Locale } from "@/lib/site/nav";

// One footer for every public page, the blog and legal included. Only real pages and real contact.
export function SiteFooter({ locale, path }: { locale: Locale; path: string }) {
  const cols = footerColumns(locale);
  const t = locale === "en"
    ? { line: "Your phone, answered. Your team, in control.", support: "Support", lang: "العربية" }
    : { line: "هاتفك يُجاب، وفريقك يتحكم.", support: "الدعم", lang: "English" };
  const f = "rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300";
  return (
    <footer className="border-t border-[#29434A] bg-ink text-white">
      <div className="mx-auto max-w-[1240px] px-5 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_repeat(4,1fr)]">
          <div>
            <Wordmark className="h-6 w-auto" />
            <p className="mt-4 max-w-[28ch] text-[15px] leading-relaxed text-[#B9C9C7]">{t.line}</p>
            <p className="mt-5 text-[15px] text-[#B9C9C7]">
              {t.support}: <a href={`mailto:${SUPPORT_EMAIL}`} className={`text-white underline-offset-4 hover:underline ${f}`} dir="ltr">{SUPPORT_EMAIL}</a>
            </p>
          </div>
          {cols.map((c) => (
            <div key={c.title}>
              <p className="text-[14px] font-semibold text-white">{c.title}</p>
              <ul className="mt-3 space-y-1">
                {c.links.map((l) => (
                  <li key={l.href + l.label}><Link href={l.href} className={`inline-flex min-h-9 items-center text-[15px] text-[#B9C9C7] hover:text-white ${f}`}>{l.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#29434A] pt-6 text-[14px] text-[#B9C9C7]">
          <p>HAJIB.AI, {COMPANY[locale]}</p>
          <Link href={otherPath(locale, path)} lang={locale === "en" ? "ar" : "en"} className={`inline-flex min-h-11 items-center hover:text-white ${f}`}>{t.lang}</Link>
        </div>
      </div>
    </footer>
  );
}
