import Link from "next/link";
import { Slip } from "@/components/slip";
import { btn, btnQuiet, link } from "@/components/ui";
import { COPY, type Locale } from "@/lib/landing-copy";
import type { PlanPrice } from "@/lib/server/stripe";

const DIGITS: Record<Locale, string[]> = { en: ["1", "2", "3", "4"], ar: ["١", "٢", "٣", "٤"] };

export function Landing({ locale, price }: { locale: Locale; price: PlanPrice | null }) {
  const t = COPY[locale];
  const ar = locale === "ar";
  const tight = ar ? "" : "tracking-tight";
  const wrap = "mx-auto max-w-6xl px-5";
  const h2 = `text-2xl font-semibold sm:text-3xl ${tight}`;
  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"}>
      <header className={`${wrap} flex items-center justify-between gap-4 py-5`}>
        <Link href={ar ? "/ar" : "/"} className="flex items-baseline gap-2">
          <span className="text-xl font-semibold tracking-tight" lang="en">Hajib</span>
          <span className="text-lg text-ink-soft" lang="ar">حاجب</span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <a href="#call" className="hidden hover:text-pen md:inline">{t.nav.how}</a>
          <a href="#pricing" className="hidden hover:text-pen md:inline">{t.nav.pricing}</a>
          <a href="#questions" className="hidden hover:text-pen md:inline">{t.nav.questions}</a>
          <Link href={ar ? "/" : "/ar"} className="hover:text-pen" lang={ar ? "en" : "ar"}>{t.nav.other}</Link>
          <Link href="/login" className="hidden hover:text-pen sm:inline">{t.nav.signIn}</Link>
          <Link href="/signup" className={btn}>
            <span className="sm:hidden">{t.nav.startShort}</span>
            <span className="hidden sm:inline">{t.nav.start}</span>
          </Link>
        </nav>
      </header>

      <main>
        <section className={`${wrap} pb-20 pt-8 lg:pt-14`}>
          <h1 className={`text-4xl font-semibold md:text-5xl lg:text-7xl ${ar ? "leading-[1.35]" : "leading-[1.06] tracking-tight"}`}>
            <span className="block">{t.hero.lines[0]}</span>
            <span className="block">{t.hero.lines[1]}</span>
          </h1>
          <div className="mt-10 grid items-start gap-12 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className={`max-w-xl text-lg text-ink-soft ${ar ? "leading-9" : "leading-8"}`}>{t.hero.body}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/signup" className={btn}>{t.hero.cta}</Link>
                <a href="#call" className={btnQuiet}>{t.hero.second}</a>
              </div>
              <p className="mt-5 max-w-md text-sm text-ink-soft">{t.hero.status}</p>
            </div>
            <div className="lg:-mt-4">
              <Slip copy={t.slip} locale={locale} />
            </div>
          </div>
        </section>

        <section id="call" className="border-t border-rule bg-sheet">
          <div className={`${wrap} grid gap-12 py-20 lg:grid-cols-[1.3fr_0.7fr]`}>
            <div>
              <h2 className={h2}>{t.call.title}</h2>
              <p className="mt-2 text-ink-soft">{t.call.intro}</p>
              <ol className="mt-8 space-y-5">
                {t.call.lines.map((line, i) => (
                  <li key={i} className="grid grid-cols-[4.5rem_1fr] gap-3">
                    <span className={`pt-0.5 text-sm font-medium ${line.who === "hajib" ? "text-pen" : "text-ink-soft"}`}>
                      {line.who === "hajib" ? t.call.hajib : t.call.caller}
                    </span>
                    <span>
                      <span lang={line.lang} dir={line.lang === "ar" ? "rtl" : "ltr"} className={`block text-lg ${line.lang === "ar" ? "leading-9" : "leading-7"} ${line.lang === "ar" && !ar ? "text-right" : ""} ${line.lang === "en" && ar ? "text-left" : ""}`}>
                        {line.text}
                      </span>
                      {line.gloss ? <span className="mt-1 block text-sm text-ink-soft">{line.gloss}</span> : null}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <aside className="lg:border-s lg:border-rule lg:ps-10">
              <h3 className="font-semibold">{t.call.notesTitle}</h3>
              <ul className="mt-4 space-y-4 text-ink-soft">
                {t.call.notes.map((note) => (
                  <li key={note} className="border-s-2 border-pen ps-3">{note}</li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        <section className="border-t border-rule">
          <div className={`${wrap} grid gap-14 py-20 lg:grid-cols-2`}>
            <div>
              <h2 className={h2}>{t.does.title}</h2>
              <dl className="mt-6 divide-y divide-rule border-y border-rule">
                {t.does.items.map(([name, text]) => (
                  <div key={name} className="py-4">
                    <dt className="font-semibold">{name}</dt>
                    <dd className="mt-1 text-ink-soft">{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <h2 className={h2}>{t.wont.title}</h2>
              <ul className="mt-6 divide-y divide-rule border-y border-rule">
                {t.wont.items.map((text) => (
                  <li key={text} className="py-4 text-ink-soft">{text}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="border-t border-rule bg-sheet">
          <div className={`${wrap} py-20`}>
            <h2 className={h2}>{t.steps.title}</h2>
            <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {t.steps.items.map(([name, text], i) => (
                <li key={name}>
                  <div className="text-4xl font-light text-pen" aria-hidden>{DIGITS[locale][i]}</div>
                  <h3 className="mt-3 font-semibold">{name}</h3>
                  <p className="mt-1 text-ink-soft">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-t border-rule">
          <div className={`${wrap} grid gap-14 py-20 lg:grid-cols-2`}>
            <div id="pricing" className="scroll-mt-8">
              <h2 className={h2}>{t.pricing.title}</h2>
              {price ? (
                <p className="mt-6 flex items-baseline gap-2" dir="ltr">
                  <span className="text-5xl font-semibold tracking-tight">{price.amountLabel}</span>
                  <span className="text-ink-soft">{t.pricing.per} {price.interval}</span>
                </p>
              ) : (
                <p className="mt-6 max-w-md text-ink-soft">{t.pricing.pending}</p>
              )}
              <h3 className="mt-8 font-semibold">{t.pricing.includesTitle}</h3>
              <ul className="mt-3 space-y-2 text-ink-soft">
                {t.pricing.includes.map((item) => (
                  <li key={item} className="border-s-2 border-slip-edge ps-3">{item}</li>
                ))}
              </ul>
              <Link href="/signup" className={`${btn} mt-8`}>{t.pricing.cta}</Link>
            </div>
            <div id="questions" className="scroll-mt-8">
              <h2 className={h2}>{t.faq.title}</h2>
              <div className="mt-6 divide-y divide-rule border-y border-rule">
                {t.faq.items.map(([question, answer]) => (
                  <details key={question} className="group py-4">
                    <summary className="cursor-pointer list-none font-semibold marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pen">
                      <span className="flex items-start justify-between gap-4">
                        {question}
                        <span aria-hidden className="text-pen transition-transform group-open:rotate-45">+</span>
                      </span>
                    </summary>
                    <p className="mt-2 text-ink-soft">{answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule bg-sheet">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-ink-soft`}>
          <span><bdi dir="ltr">© 2026 Hajib AI.</bdi> {t.footer.place}.</span>
          <span className="flex gap-5">
            <Link href="/legal/terms" className={link}>{t.footer.terms}</Link>
            <Link href="/legal/privacy" className={link}>{t.footer.privacy}</Link>
            <Link href="/login" className={link}>{t.nav.signIn}</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
