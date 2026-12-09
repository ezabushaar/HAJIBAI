import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { TestCall } from "@/components/test-call";
import { INDUSTRIES, type Industry } from "@/lib/industries";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const primary = `inline-flex h-12 items-center justify-center gap-2 rounded-full bg-carbon px-6 text-[15px] font-medium text-white shadow-[0_8px_20px_-8px_rgba(11,16,21,0.5)] transition-[transform,background-color] hover:bg-graphite active:scale-[0.98] ${focus}`;
const secondary = `inline-flex h-12 items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-6 text-[15px] font-medium text-carbon transition-colors hover:bg-neutral-50 ${focus}`;

const UI = {
  en: {
    other: "العربية",
    signIn: "Sign in",
    start: "Get started",
    for: "HAJIB.AI for",
    cta: "Set up your receptionist",
    demoTitle: "Talk to Hajib now",
    demoBody: "Call a made-up business from your browser. Ask anything a customer would. Two minutes, no sign-up, nothing is recorded.",
    demoNone: "Hear Hajib as a restaurant, clinic, home service, salon or masjid.",
    demoLink: "Try a live demo",
    asks: "What your callers ask",
    does: "What Hajib does for you",
    sample: "A sample call",
    hajib: "Hajib",
    caller: "Caller",
    faq: "Questions",
    more: "Other industries",
    closing: "Your phone rings. Hajib answers.",
    honest: "Hajib always tells callers it is an AI assistant, and only says what you approved.",
  },
  ar: {
    other: "English",
    signIn: "تسجيل الدخول",
    start: "ابدأ الآن",
    for: "حاجب لـ",
    cta: "جهّز موظف الاستقبال",
    demoTitle: "تحدّث مع حاجب الآن",
    demoBody: "اتصل بنشاط تجريبي من متصفحك. اسأل أي شيء يسأله العميل. دقيقتان، دون تسجيل، ولا يُسجَّل شيء.",
    demoNone: "اسمع حاجب في مطعم أو عيادة أو خدمات منزلية أو صالون أو مسجد.",
    demoLink: "جرّب العرض المباشر",
    asks: "ما يسأله المتصلون",
    does: "ما يفعله حاجب لك",
    sample: "مكالمة نموذجية",
    hajib: "حاجب",
    caller: "المتصل",
    faq: "أسئلة",
    more: "قطاعات أخرى",
    closing: "يرن هاتفك. يرد حاجب.",
    honest: "يخبر حاجب المتصلين دائمًا أنه مساعد ذكاء اصطناعي، ولا يقول إلا ما اعتمدته.",
  },
};

// One industry's page: its own promise, the questions its callers ask, a sample call, a live demo
// (for industries with a demo business), and its own questions, with structured data for search.
export function IndustryPage({ ind, locale }: { ind: Industry; locale: "en" | "ar" }) {
  const c = ind[locale];
  const u = UI[locale];
  const ar = locale === "ar";
  const base = ar ? "/ar/for" : "/for";
  const wrap = "mx-auto max-w-6xl px-5 sm:px-8";
  const display = ar ? "font-display-ar font-bold leading-[1.25] text-[clamp(2.2rem,5vw,3.75rem)]" : "font-semibold leading-[1.02] tracking-[-0.045em] text-[clamp(2.5rem,6vw,4.5rem)]";
  const h2 = ar ? "font-display-ar text-2xl font-bold" : "text-[1.75rem] font-semibold tracking-[-0.03em]";
  const body = `text-neutral-600 ${ar ? "leading-[1.9]" : "leading-relaxed"}`;
  const demoFallback = INDUSTRIES.find((i) => i.slug === "restaurants")!;
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: `HAJIB.AI ${c.name}`,
      serviceType: "AI voice receptionist",
      provider: { "@type": "Organization", name: "HAJIB.AI", url: "https://hajib.ai" },
      areaServed: "US",
      availableLanguage: ["English", "Arabic"],
      description: c.sub,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: c.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  ];

  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="bg-white text-carbon">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl">
        <div className={`${wrap} flex h-16 items-center justify-between gap-4`}>
          <Link href={ar ? "/ar" : "/"} className={`shrink-0 rounded p-1 ${focus}`} aria-label="HAJIB.AI">
            <Wordmark className="h-[18px] w-auto text-carbon" />
          </Link>
          <nav className="flex items-center gap-1 text-sm text-neutral-600 sm:gap-2">
            <Link href={`${ar ? "/for" : "/ar/for"}/${ind.slug}`} lang={ar ? "en" : "ar"} className={`inline-flex h-9 items-center rounded-full px-3 hover:bg-neutral-100 ${focus}`}>{u.other}</Link>
            <Link href="/login" className={`hidden h-9 items-center rounded-full px-3 font-medium text-carbon hover:bg-neutral-100 sm:inline-flex ${focus}`}>{u.signIn}</Link>
            <Link href="/signup" className={`inline-flex h-9 items-center rounded-full bg-carbon px-4 font-medium text-white hover:bg-graphite ${focus}`}>{u.start}</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className={`${wrap} grid items-center gap-12 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:pb-24`}>
          <div className="hj-enter">
            <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-3 py-1 text-sm text-neutral-700">
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 text-teal-600" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <path d={ind.icon} />
              </svg>
              {ar ? `${u.for}${c.name}` : `${u.for} ${c.name}`}
            </p>
            <h1 className={`mt-6 ${display}`}>{c.title}</h1>
            <p className={`mt-6 max-w-[34rem] text-lg ${body}`}>{c.sub}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className={primary}>{u.cta}</Link>
              <a href="#demo" className={secondary}>{u.demoTitle}</a>
            </div>
            <p className="mt-5 text-sm text-neutral-500">{u.honest}</p>
          </div>

          <figure id="demo" className="relative scroll-mt-24 overflow-hidden rounded-[28px] bg-carbon p-6 text-white shadow-[0_30px_80px_-30px_rgba(11,16,21,0.6)] sm:p-8">
            <div aria-hidden className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full border border-teal-400/20" />
            <div aria-hidden className="pointer-events-none absolute -end-12 -top-12 h-48 w-48 rounded-full border border-teal-400/25" />
            <h2 className="relative text-xl font-semibold">{u.demoTitle}</h2>
            <p className="relative mt-2 text-sm text-white/70">{ind.demo ? u.demoBody : u.demoNone}</p>
            <div className="relative mt-6">
              {ind.demo ? (
                <TestCall tone="dark" locale={locale} demo={ind.slug} label={u.demoTitle} />
              ) : (
                <Link href={`${base}/${demoFallback.slug}#demo`} className="inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-medium text-carbon hover:bg-neutral-100">
                  {u.demoLink}
                </Link>
              )}
            </div>
            <ol className="relative mt-8 space-y-3" aria-label={u.sample}>
              {c.sample.map(([who, text], i) => (
                <li key={i} className={`flex ${who === "caller" ? "justify-end" : "justify-start"}`}>
                  <p
                    dir="auto"
                    className={`max-w-[85%] px-4 py-2.5 text-[15px] leading-relaxed ${who === "caller" ? "rounded-2xl rounded-se-md bg-white text-carbon" : "rounded-2xl rounded-ss-md bg-white/10 text-white"}`}
                  >
                    <span className="mb-0.5 block text-[11px] font-medium opacity-60">{who === "caller" ? u.caller : u.hajib}</span>
                    {text}
                  </p>
                </li>
              ))}
            </ol>
          </figure>
        </section>

        <section className="bg-neutral-50">
          <div className={`${wrap} grid gap-12 py-16 sm:py-24 lg:grid-cols-[0.8fr_1.2fr]`}>
            <div>
              <h2 className={h2}>{u.asks}</h2>
              <ul className="mt-6 flex flex-wrap gap-2">
                {c.asks.map((q) => (
                  <li key={q} className="rounded-full border border-neutral-200 bg-white px-4 py-2 text-[15px]" dir="auto">&ldquo;{q}&rdquo;</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className={h2}>{u.does}</h2>
              <dl className="mt-6 grid gap-6 sm:grid-cols-2">
                {c.does.map(([name, text]) => (
                  <div key={name} className="border-t border-neutral-200 pt-4">
                    <dt className="font-semibold">{name}</dt>
                    <dd className={`mt-1 text-[15px] ${body}`}>{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section className={`${wrap} py-16 sm:py-24`}>
          <h2 className={h2}>{u.faq}</h2>
          <dl className="mt-8 grid gap-6 lg:grid-cols-2">
            {c.faq.map(([q, a]) => (
              <div key={q} className="rounded-2xl border border-neutral-200 p-5">
                <dt className="font-semibold">{q}</dt>
                <dd className={`mt-2 text-[15px] ${body}`}>{a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="bg-carbon text-white">
          <div className={`${wrap} flex flex-wrap items-center justify-between gap-6 py-14`}>
            <p className={ar ? "font-display-ar text-2xl font-bold" : "text-2xl font-semibold tracking-[-0.02em]"}>{u.closing}</p>
            <Link href="/signup" className="inline-flex h-12 items-center rounded-full bg-teal-500 px-6 text-[15px] font-medium text-carbon hover:bg-teal-400">{u.cta}</Link>
          </div>
        </section>

        <nav aria-label={u.more} className={`${wrap} py-12`}>
          <h2 className="text-sm font-medium text-neutral-500">{u.more}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {INDUSTRIES.filter((i) => i.slug !== ind.slug).map((i) => (
              <li key={i.slug}>
                <Link href={`${base}/${i.slug}`} className={`inline-flex h-9 items-center rounded-full border border-neutral-200 px-4 text-sm hover:bg-neutral-50 ${focus}`}>{i[locale].name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </div>
  );
}
