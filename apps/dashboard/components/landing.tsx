import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { CallCard } from "@/components/call-card";
import { btn, btnQuiet, link } from "@/components/ui";
import { COPY, type Locale } from "@/lib/landing-copy";
import { industryHref } from "@/components/industry-page";
import { INDUSTRY_CHROME, type Industry } from "@/lib/industry-copy";
import type { PlanPrice } from "@/lib/server/stripe";

// The landing cards, in order, and the page each one opens. Cards without a page stay plain.
const INDUSTRY_CARDS: Array<Industry | null> = ["clinic", "restaurant", "wholesale", null, null, "masjid"];

const two = (n: number) => String(n).padStart(2, "0");

export function Landing({ locale, price }: { locale: Locale; price: PlanPrice | null }) {
  const t = COPY[locale];
  const ar = locale === "ar";
  const wrap = "mx-auto max-w-6xl px-6";
  // Latin headlines tighten as they grow. Arabic never takes tracking and needs taller lines.
  const display = ar
    ? "font-display-ar font-bold leading-[1.28] text-[clamp(2.75rem,6.4vw,4.75rem)]"
    : "font-semibold leading-none tracking-[-0.045em] text-[clamp(3rem,7.2vw,5.5rem)]";
  const h2 = ar
    ? "font-display-ar font-bold leading-[1.28] text-[clamp(1.75rem,3.2vw,2.5rem)]"
    : "font-semibold leading-[1.1] tracking-[-0.03em] text-[clamp(2rem,3.6vw,2.75rem)]";
  const h3 = ar ? "font-display-ar text-lg font-bold" : "text-lg font-semibold tracking-[-0.01em]";
  const over = ar ? "text-sm font-medium text-neutral-600" : "font-mono text-[11px] uppercase tracking-[0.08em] text-neutral-600";
  const body = "text-neutral-600";
  const num = "font-mono text-xs tabular-nums text-teal-700";

  const Overline = ({ children, dot }: { children: React.ReactNode; dot?: boolean }) => (
    <p className={`flex items-center gap-2 ${over}`}>
      {dot ? <span aria-hidden className="h-2 w-2 rounded-full bg-teal-500" /> : null}
      {children}
    </p>
  );

  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"}>
      <header className={`${wrap} flex h-16 items-center justify-between gap-6`}>
        <Link href={ar ? "/ar" : "/"} className="shrink-0 p-1" aria-label="HAJIB.AI">
          <Wordmark className="h-[18px] w-auto text-carbon" />
        </Link>
        <nav className="flex items-center gap-6 text-sm text-neutral-700">
          <a href="#how" className="hidden hover:text-carbon md:inline">{t.nav.how}</a>
          <a href="#industries" className="hidden hover:text-carbon md:inline">{t.nav.industries}</a>
          <a href="#pricing" className="hidden hover:text-carbon md:inline">{t.nav.pricing}</a>
          <a href="#questions" className="hidden hover:text-carbon lg:inline">{t.nav.questions}</a>
          <Link href={ar ? "/" : "/ar"} className="hover:text-carbon" lang={ar ? "en" : "ar"}>{t.nav.other}</Link>
          <Link href="/login" className="hidden font-medium text-carbon sm:inline">{t.nav.signIn}</Link>
          <Link href="/signup" className={`${btn} h-9`}>{t.nav.start}</Link>
        </nav>
      </header>

      <main>
        <section className={`${wrap} grid items-center gap-14 overflow-x-clip pb-24 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:pt-20`}>
          <div>
            <Overline dot>{t.hero.overline}</Overline>
            <h1 className={`mt-5 ${display}`}>
              {t.hero.lines.map((line) => (
                <span key={line} className="block">{line}</span>
              ))}
            </h1>
            <p className={`mt-7 max-w-[34rem] text-lg ${body} ${ar ? "" : "leading-[1.6]"}`}>{t.hero.body}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className={btn}>{t.hero.cta}</Link>
              <a href="#sample" className={btnQuiet}>{t.hero.second}</a>
            </div>
            <p className={`mt-6 text-slate ${ar ? "text-xs" : "font-mono text-[11px]"}`}>{t.hero.note}</p>
          </div>
          <CallCard copy={t.card} locale={locale} />
        </section>

        <section id="how" className="scroll-mt-6 border-t border-neutral-200 bg-cloud">
          <div className={`${wrap} py-24`}>
            <Overline>{t.how.overline}</Overline>
            <h2 className={`mt-4 max-w-2xl ${h2}`}>{t.how.title}</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3">
              {t.how.steps.map(([name, text], i) => (
                <li key={name} className="border-t border-neutral-300 pt-5">
                  <div className={num} dir="ltr">{two(i + 1)}</div>
                  <h3 className={`mt-3 ${h3}`}>{name}</h3>
                  <p className={`mt-2 ${body}`}>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="sample" className="scroll-mt-6 border-t border-neutral-200">
          <div className={`${wrap} grid gap-14 py-24 lg:grid-cols-[1.25fr_0.75fr]`}>
            <div>
              <Overline>{t.sample.overline}</Overline>
              <h2 className={`mt-4 ${h2}`}>{t.sample.title}</h2>
              <p className={`mt-3 ${body}`}>{t.sample.intro}</p>
              <ol className="mt-10 space-y-5">
                {t.sample.lines.map((line, i) => (
                  <li key={i} className="grid grid-cols-[4.5rem_1fr] gap-3">
                    <span className={`pt-1 text-sm font-medium ${line.who === "hajib" ? "text-carbon" : "text-slate"}`}>
                      {line.who === "hajib" ? t.sample.hajib : t.sample.caller}
                    </span>
                    <span>
                      <span
                        lang={line.lang}
                        dir={line.lang === "ar" ? "rtl" : "ltr"}
                        className={`block text-lg ${line.lang === "ar" ? "leading-[1.85]" : "leading-[1.6] tracking-normal"} ${line.lang === "ar" && !ar ? "text-right" : ""} ${line.lang === "en" && ar ? "text-left" : ""}`}
                      >
                        {line.text}
                      </span>
                      {line.gloss ? <span className="mt-1 block text-sm text-slate">{line.gloss}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <aside className="lg:border-s lg:border-neutral-200 lg:ps-10">
              <h3 className={h3}>{t.sample.notesTitle}</h3>
              <ul className={`mt-5 space-y-4 text-[15px] ${body}`}>
                {t.sample.notes.map((note) => (
                  <li key={note} className="flex gap-3">
                    <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-carbon" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        <section id="industries" className="scroll-mt-6 border-t border-neutral-200 bg-cloud">
          <div className={`${wrap} py-24`}>
            <Overline>{t.industries.overline}</Overline>
            <h2 className={`mt-4 max-w-2xl ${h2}`}>{t.industries.title}</h2>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {t.industries.items.map(([name, text], i) => {
                const page = INDUSTRY_CARDS[i];
                return (
                  <li key={name} className="rounded-lg border border-neutral-200 bg-white p-5">
                    <h3 className={h3}>{name}</h3>
                    <p className={`mt-1.5 text-[15px] ${body}`}>{text}</p>
                    {page && <Link href={industryHref(locale, page)} className={`${link} mt-3 inline-block text-sm`}>{INDUSTRY_CHROME[locale].read}</Link>}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className="border-t border-neutral-200">
          <div className={`${wrap} py-24`}>
            <Overline>{t.expect.overline}</Overline>
            <div className="mt-4 grid gap-14 lg:grid-cols-2">
              <div>
                <h2 className={h2}>{t.expect.doesTitle}</h2>
                <dl className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
                  {t.expect.does.map(([name, text]) => (
                    <div key={name} className="py-4">
                      <dt className="font-medium">{name}</dt>
                      <dd className={`mt-1 text-[15px] ${body}`}>{text}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div>
                <h2 className={h2}>{t.expect.wontTitle}</h2>
                <ul className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
                  {t.expect.wont.map((text) => (
                    <li key={text} className={`py-4 text-[15px] ${body}`}>{text}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-neutral-200 bg-cloud">
          <div className={`${wrap} py-24`}>
            <Overline>{t.setup.overline}</Overline>
            <h2 className={`mt-4 ${h2}`}>{t.setup.title}</h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {t.setup.steps.map(([name, text], i) => (
                <li key={name} className="border-t border-neutral-300 pt-5">
                  <div className={num} dir="ltr">{two(i + 1)}</div>
                  <h3 className={`mt-3 ${h3}`}>{name}</h3>
                  <p className={`mt-2 text-[15px] ${body}`}>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-t border-neutral-200">
          <div className={`${wrap} grid gap-16 py-24 lg:grid-cols-2`}>
            <div id="pricing" className="scroll-mt-6">
              <Overline>{t.pricing.overline}</Overline>
              <h2 className={`mt-4 ${h2}`}>{t.pricing.title}</h2>
              <div className="mt-8 rounded-lg border border-carbon p-6">
                {price ? (
                  <p className="flex items-baseline gap-2" dir="ltr">
                    <span className="font-mono text-5xl font-medium tabular-nums tracking-[-0.02em]">{price.amountLabel}</span>
                    <span className={body}>{t.pricing.per} {price.interval}</span>
                  </p>
                ) : (
                  <p className={body}>{t.pricing.pending}</p>
                )}
                <h3 className="mt-6 text-sm font-medium">{t.pricing.includesTitle}</h3>
                <ul className={`mt-3 space-y-2 text-[15px] ${body}`}>
                  {t.pricing.includes.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-carbon" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <Link href="/signup" className={`${btn} mt-7`}>{t.pricing.cta}</Link>
              </div>
            </div>
            <div id="questions" className="scroll-mt-6">
              <Overline>{t.faq.overline}</Overline>
              <h2 className={`mt-4 ${h2}`}>{t.faq.title}</h2>
              <div className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
                {t.faq.items.map(([question, answer]) => (
                  <details key={question} className="group py-4">
                    <summary className="cursor-pointer list-none font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 [&::-webkit-details-marker]:hidden">
                      <span className="flex items-start justify-between gap-4">
                        {question}
                        <span aria-hidden className="font-mono text-slate transition-transform duration-200 group-open:rotate-45">+</span>
                      </span>
                    </summary>
                    <p className={`mt-2 text-[15px] ${body}`}>{answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-slate`}>
          <bdi dir="ltr">© 2026 HAJIB.AI</bdi>
          <span className="flex gap-6">
            <Link href="/legal/terms" className={link}>{t.footer.terms}</Link>
            <Link href="/legal/privacy" className={link}>{t.footer.privacy}</Link>
            <Link href="/login" className={link}>{t.nav.signIn}</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
