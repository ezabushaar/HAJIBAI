import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { HearHajib } from "@/components/hear-hajib";
import { COPY, type Locale } from "@/lib/landing-copy";
import type { PlanPrice } from "@/lib/server/stripe";

// The public page. One bold moment, the hero's dark "listening" panel where you can hear a real
// Hajib voice; everything after it stays quiet, white and roomy, so the product does the talking.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const primary = `inline-flex h-12 items-center justify-center gap-2 rounded-full bg-carbon px-6 text-[15px] font-medium text-white shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_8px_20px_-8px_rgba(11,16,21,0.5)] transition-[transform,background-color] hover:bg-graphite active:scale-[0.98] ${focus}`;
const secondary = `inline-flex h-12 items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-6 text-[15px] font-medium text-carbon transition-colors hover:border-neutral-400 hover:bg-neutral-50 ${focus}`;

function Rings({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 600 600" fill="none" className={`pointer-events-none ${className}`}>
      {[60, 105, 150, 195, 240, 285].map((r, i) => (
        <circle key={r} cx="300" cy="300" r={r} stroke="currentColor" strokeWidth="1" opacity={0.5 - i * 0.07} />
      ))}
    </svg>
  );
}

function Check({ off }: { off?: boolean }) {
  return (
    <span aria-hidden className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${off ? "bg-neutral-100 text-neutral-500" : "bg-teal-50 text-teal-700"}`}>
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <path d={off ? "M7 7l10 10M17 7 7 17" : "m5 12 5 5 9-10"} />
      </svg>
    </span>
  );
}

export function Landing({ locale, price }: { locale: Locale; price: PlanPrice | null }) {
  const t = COPY[locale];
  const ar = locale === "ar";
  const wrap = "mx-auto max-w-6xl px-5 sm:px-8";
  const display = ar
    ? "font-display-ar font-bold leading-[1.25] text-[clamp(2.6rem,6vw,4.5rem)]"
    : "font-semibold leading-[0.98] tracking-[-0.05em] text-[clamp(3rem,7vw,5.75rem)]";
  const h2 = ar
    ? "font-display-ar font-bold leading-[1.3] text-[clamp(1.75rem,3.2vw,2.5rem)]"
    : "font-semibold leading-[1.05] tracking-[-0.035em] text-[clamp(2rem,3.8vw,3rem)]";
  const h3 = ar ? "font-display-ar text-lg font-bold" : "text-[17px] font-semibold tracking-[-0.015em]";
  const body = `text-neutral-600 ${ar ? "leading-[1.9]" : "leading-relaxed"}`;
  const eyebrow = "text-sm font-medium text-teal-700";

  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="bg-white text-carbon">
      <header className="sticky top-0 z-40 border-b border-transparent bg-white/80 backdrop-blur-xl supports-[backdrop-filter]:bg-white/70">
        <div className={`${wrap} flex h-16 items-center justify-between gap-6`}>
          <Link href={ar ? "/ar" : "/"} className={`shrink-0 rounded p-1 ${focus}`} aria-label="HAJIB.AI">
            <Wordmark className="h-[18px] w-auto text-carbon" />
          </Link>
          <nav className="flex items-center gap-1 text-sm text-neutral-600 sm:gap-2">
            {[
              ["#how", t.nav.how, "md:inline-flex"],
              ["#industries", t.nav.industries, "md:inline-flex"],
              ["#pricing", t.nav.pricing, "md:inline-flex"],
              ["#questions", t.nav.questions, "lg:inline-flex"],
            ].map(([href, text, show]) => (
              <a key={href} href={href} className={`hidden h-9 items-center rounded-full px-3 transition-colors hover:bg-neutral-100 hover:text-carbon ${show} ${focus}`}>
                {text}
              </a>
            ))}
            <Link href={ar ? "/" : "/ar"} lang={ar ? "en" : "ar"} className={`inline-flex h-9 items-center rounded-full px-3 hover:bg-neutral-100 hover:text-carbon ${focus}`}>
              {t.nav.other}
            </Link>
            <Link href="/login" className={`hidden h-9 items-center rounded-full px-3 font-medium text-carbon hover:bg-neutral-100 sm:inline-flex ${focus}`}>
              {t.nav.signIn}
            </Link>
            <Link href="/signup" className={`inline-flex h-9 items-center rounded-full bg-carbon px-4 font-medium text-white hover:bg-graphite ${focus}`}>
              {t.nav.start}
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero: the promise on one side, the voice on the other. */}
        <section className={`${wrap} grid items-center gap-12 pb-20 pt-10 sm:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:pb-28 lg:pt-20`}>
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1 text-sm text-neutral-700 shadow-[0_1px_2px_rgba(11,16,21,0.04)]">
              <span aria-hidden className="hj-pulse h-2 w-2 rounded-full bg-teal-500" />
              {t.hero.overline}
            </p>
            <h1 className={`mt-6 ${display}`}>
              {t.hero.lines.map((line) => (
                <span key={line} className="block">{line}</span>
              ))}
            </h1>
            <p className={`mt-7 max-w-[34rem] text-lg ${body}`}>{t.hero.body}</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/signup" className={primary}>
                {t.hero.cta}
                <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 rtl:rotate-180" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <a href="#sample" className={secondary}>{t.hero.second}</a>
            </div>
            <p className="mt-6 flex items-center gap-2 text-sm text-neutral-500">
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 text-teal-600" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z" />
              </svg>
              {t.hero.note}
            </p>
          </div>

          <figure className="relative">
            <div className="relative overflow-hidden rounded-[28px] bg-carbon p-6 text-white shadow-[0_30px_80px_-30px_rgba(11,16,21,0.6)] sm:p-8">
              <Rings className="absolute -end-40 -top-40 h-[34rem] w-[34rem] text-teal-400/40" />
              <div className="relative flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-white/80">
                  <span aria-hidden className="hj-pulse h-2 w-2 rounded-full bg-teal-400" />
                  {t.card.incoming}
                  <span className="font-mono text-xs tabular-nums text-white/50" dir="ltr">02:41</span>
                </span>
                <span className="rounded-full bg-teal-400/15 px-2.5 py-0.5 text-xs font-medium text-teal-200 ring-1 ring-inset ring-teal-400/30">{t.card.live}</span>
              </div>
              <div className="relative mt-6 space-y-3">
                <p className="text-xs text-white/50">{t.card.business}</p>
                <p className="w-fit max-w-[85%] rounded-2xl rounded-ss-md bg-white/10 px-4 py-2.5 text-[15px]">{t.card.caller}</p>
                <p className="ms-auto w-fit max-w-[85%] rounded-2xl rounded-se-md bg-white px-4 py-2.5 text-[15px] text-carbon">{t.card.reply}</p>
              </div>
              <div className="relative mt-8 border-t border-white/10 pt-6">
                <HearHajib
                  defaultLang={ar ? "ar" : "en"}
                  labels={{ listen: t.hero.listen, pause: t.hero.pause, note: t.hero.listenNote, en: "English", ar: "عربي" }}
                />
              </div>
            </div>
            <figcaption className="mt-4 text-center text-sm text-neutral-500">{t.card.caption}</figcaption>
          </figure>
        </section>

        {/* How it works: a call, in three moments, along one line. */}
        <section id="how" className="scroll-mt-20 bg-neutral-50">
          <div className={`${wrap} py-20 sm:py-28`}>
            <p className={eyebrow}>{t.how.overline}</p>
            <h2 className={`mt-3 max-w-2xl ${h2}`}>{t.how.title}</h2>
            <ol className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
              <span aria-hidden className="absolute inset-x-0 top-[1.375rem] hidden h-px bg-gradient-to-r from-teal-500 via-neutral-300 to-neutral-200 md:block rtl:bg-gradient-to-l" />
              {t.how.steps.map(([name, text], i) => (
                <li key={name} className="relative">
                  <span className={`relative flex h-11 w-11 items-center justify-center rounded-full border text-sm font-semibold ${i === 0 ? "border-teal-500 bg-teal-500 text-carbon" : "border-neutral-300 bg-white text-neutral-700"}`}>
                    {i + 1}
                  </span>
                  <h3 className={`mt-5 ${h3}`}>{name}</h3>
                  <p className={`mt-2 max-w-xs ${body}`}>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* A sample call, as a conversation, with what to notice beside it. */}
        <section id="sample" className="scroll-mt-20">
          <div className={`${wrap} grid gap-14 py-20 sm:py-28 lg:grid-cols-[1.2fr_0.8fr]`}>
            <div>
              <p className={eyebrow}>{t.sample.overline}</p>
              <h2 className={`mt-3 ${h2}`}>{t.sample.title}</h2>
              <p className={`mt-3 ${body}`}>{t.sample.intro}</p>
              <ol className="mt-10 space-y-4 rounded-3xl border border-neutral-200 bg-neutral-50/60 p-5 sm:p-7">
                {t.sample.lines.map((line, i) => {
                  const hajib = line.who === "hajib";
                  return (
                    <li key={i} className={`flex flex-col ${hajib ? "items-start" : "items-end"}`}>
                      <span className="mb-1 px-1 text-xs font-medium text-neutral-500">{hajib ? t.sample.hajib : t.sample.caller}</span>
                      <span
                        lang={line.lang}
                        dir={line.lang === "ar" ? "rtl" : "ltr"}
                        className={`max-w-[88%] px-4 py-2.5 text-[16px] ${line.lang === "ar" ? "leading-[1.85]" : "leading-relaxed"} ${
                          hajib ? "rounded-2xl rounded-ss-md bg-carbon text-white" : "rounded-2xl rounded-se-md bg-white text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.06)] ring-1 ring-neutral-200"
                        }`}
                      >
                        {line.text}
                      </span>
                      {line.gloss ? <span className="mt-1 px-1 text-sm text-neutral-500">{line.gloss}</span> : null}
                    </li>
                  );
                })}
              </ol>
            </div>
            <aside className="lg:pt-24">
              <h3 className={h3}>{t.sample.notesTitle}</h3>
              <ul className="mt-6 space-y-5">
                {t.sample.notes.map((note) => (
                  <li key={note} className="flex gap-3">
                    <Check />
                    <span className={`text-[15px] ${body}`}>{note}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </section>

        {/* Industries: plain rows, each one a business that answers its phone. */}
        <section id="industries" className="scroll-mt-20 bg-neutral-50">
          <div className={`${wrap} py-20 sm:py-28`}>
            <p className={eyebrow}>{t.industries.overline}</p>
            <h2 className={`mt-3 max-w-2xl ${h2}`}>{t.industries.title}</h2>
            <ul className="mt-12 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {t.industries.items.map(([name, text]) => (
                <li key={name} className="border-t border-neutral-200 py-6">
                  <h3 className={h3}>{name}</h3>
                  <p className={`mt-1.5 text-[15px] ${body}`}>{text}</p>
                </li>
              ))}
            </ul>
            <Link href={locale === "ar" ? "/ar/for/restaurants" : "/for/restaurants"} className={`mt-8 inline-flex h-11 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium hover:bg-neutral-50 ${focus}`}>
              {locale === "ar" ? "صفحة لكل قطاع، مع عرض مباشر" : "See your industry, with a live demo"}
            </Link>
          </div>
        </section>

        {/* What it does and what it will not: honesty as a feature. */}
        <section>
          <div className={`${wrap} py-20 sm:py-28`}>
            <p className={eyebrow}>{t.expect.overline}</p>
            <div className="mt-3 grid gap-12 lg:grid-cols-2 lg:gap-16">
              <div>
                <h2 className={h2}>{t.expect.doesTitle}</h2>
                <dl className="mt-10 space-y-6">
                  {t.expect.does.map(([name, text]) => (
                    <div key={name} className="flex gap-4">
                      <Check />
                      <div>
                        <dt className="font-semibold">{name}</dt>
                        <dd className={`mt-1 text-[15px] ${body}`}>{text}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="rounded-3xl bg-neutral-50 p-7 sm:p-9">
                <h2 className={h2}>{t.expect.wontTitle}</h2>
                <ul className="mt-10 space-y-5">
                  {t.expect.wont.map((text) => (
                    <li key={text} className="flex gap-4">
                      <Check off />
                      <span className={`text-[15px] ${body}`}>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Setup: four steps from sign-up to the first call. */}
        <section className="bg-neutral-50">
          <div className={`${wrap} py-20 sm:py-28`}>
            <p className={eyebrow}>{t.setup.overline}</p>
            <h2 className={`mt-3 ${h2}`}>{t.setup.title}</h2>
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {t.setup.steps.map(([name, text], i) => (
                <li key={name} className="rounded-2xl bg-white p-6 ring-1 ring-neutral-200">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-sm font-semibold text-neutral-700">{i + 1}</span>
                  <h3 className={`mt-5 ${h3}`}>{name}</h3>
                  <p className={`mt-2 text-[15px] ${body}`}>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing and questions. */}
        <section>
          <div className={`${wrap} grid gap-16 py-20 sm:py-28 lg:grid-cols-[0.9fr_1.1fr]`}>
            <div id="pricing" className="scroll-mt-20">
              <p className={eyebrow}>{t.pricing.overline}</p>
              <h2 className={`mt-3 ${h2}`}>{t.pricing.title}</h2>
              <div className="relative mt-10 overflow-hidden rounded-3xl bg-carbon p-7 text-white sm:p-9">
                <Rings className="absolute -bottom-56 -end-56 h-[30rem] w-[30rem] text-teal-400/30" />
                <div className="relative">
                  {price ? (
                    <p className="flex items-baseline gap-2" dir="ltr">
                      <span className="text-6xl font-semibold tabular-nums tracking-[-0.04em]">{price.amountLabel}</span>
                      <span className="text-white/60">{t.pricing.per} {price.interval}</span>
                    </p>
                  ) : (
                    <p className="text-lg text-white/80">{t.pricing.pending}</p>
                  )}
                  <h3 className="mt-8 text-sm font-medium text-white/60">{t.pricing.includesTitle}</h3>
                  <ul className="mt-4 space-y-3">
                    {t.pricing.includes.map((item) => (
                      <li key={item} className="flex gap-3 text-[15px] text-white/90">
                        <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-400/20 text-teal-300">
                          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
                        </span>
                        {item}
                      </li>
                    ))}
                  </ul>
                  <Link href="/signup" className={`mt-9 inline-flex h-12 w-full items-center justify-center rounded-full bg-teal-400 text-[15px] font-semibold text-carbon transition-colors hover:bg-teal-300 ${focus}`}>
                    {t.pricing.cta}
                  </Link>
                </div>
              </div>
            </div>
            <div id="questions" className="scroll-mt-20">
              <p className={eyebrow}>{t.faq.overline}</p>
              <h2 className={`mt-3 ${h2}`}>{t.faq.title}</h2>
              <div className="mt-10 space-y-3">
                {t.faq.items.map(([question, answer]) => (
                  <details key={question} className="group rounded-2xl bg-neutral-50 px-5 py-4 transition-colors open:bg-white open:ring-1 open:ring-neutral-200">
                    <summary className={`cursor-pointer list-none rounded font-medium ${focus} [&::-webkit-details-marker]:hidden`}>
                      <span className="flex items-start justify-between gap-4">
                        {question}
                        <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-neutral-500 ring-1 ring-neutral-200 transition-transform duration-200 group-open:rotate-45">
                          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                        </span>
                      </span>
                    </summary>
                    <p className={`mt-3 text-[15px] ${body}`}>{answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Closing: the promise again, on dark, with one thing to do. */}
        <section className={`${wrap} pb-20`}>
          <div className="relative overflow-hidden rounded-[32px] bg-carbon px-6 py-16 text-center text-white sm:px-12 sm:py-20">
            <Rings className="absolute left-1/2 top-1/2 h-[46rem] w-[46rem] -translate-x-1/2 -translate-y-1/2 text-teal-400/25" />
            <div className="relative">
              <h2 className={`mx-auto max-w-2xl ${h2}`}>{t.hero.closing}</h2>
              <p className="mx-auto mt-4 max-w-lg text-white/70">{t.hero.note}</p>
              <Link href="/signup" className={`mt-9 inline-flex h-12 items-center justify-center rounded-full bg-white px-7 text-[15px] font-semibold text-carbon transition-colors hover:bg-neutral-100 ${focus}`}>
                {t.hero.cta}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-8 text-sm text-neutral-500`}>
          <span className="flex items-center gap-3">
            <Wordmark className="h-3.5 w-auto text-carbon" />
            <bdi dir="ltr">© 2026</bdi>
          </span>
          <span className="flex gap-6">
            <Link href="/legal/terms" className={`hover:text-carbon ${focus}`}>{t.footer.terms}</Link>
            <Link href="/legal/privacy" className={`hover:text-carbon ${focus}`}>{t.footer.privacy}</Link>
            <Link href="/login" className={`hover:text-carbon ${focus}`}>{t.nav.signIn}</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
