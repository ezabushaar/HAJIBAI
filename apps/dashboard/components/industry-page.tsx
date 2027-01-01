import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { Doorway } from "@/components/doorway";
import { TestCall } from "@/components/test-call";
import { INDUSTRIES, type Industry } from "@/lib/industries";
import { PlanCards } from "@/components/plan-cards";
import { PLAN_FAQ } from "@/lib/plan-faq";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const primary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-500 px-6 text-[15px] font-semibold text-[#04201B] transition-[transform,background-color] hover:bg-teal-400 active:scale-[0.97] ${focus}`;
const secondary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-white px-6 text-[15px] font-semibold text-ink transition-colors hover:border-neutral-300 ${focus}`;

const UI = {
  en: {
    other: "العربية",
    signIn: "Sign in",
    start: "Try it free",
    for: "HAJIB.AI for",
    cta: "Try it free",
    noCard: "14 days free. No credit card. Cancel anytime.",
    plans: "Plans from $19 a month. Pay by the call.",
    plansSub: "Every feature on every plan. Start with a free trial, no card needed.",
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
    start: "جرّبه مجانًا",
    for: "حاجب لـ",
    cta: "جرّبه مجانًا",
    noCard: "١٤ يومًا مجانًا. بدون بطاقة ائتمان. ألغِ متى شئت.",
    plans: "خطط من 19 دولارًا شهريًا. ادفع حسب المكالمات.",
    plansSub: "كل الميزات في كل الخطط. ابدأ بتجربة مجانية بدون بطاقة.",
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
  const c0 = ind[locale];
  const c = { ...c0, faq: [...c0.faq, ...PLAN_FAQ[locale]] };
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
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="bg-white text-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="sticky top-0 z-40 border-b border-line/70 bg-white/85 backdrop-blur-xl">
        <div className={`${wrap} flex h-16 items-center justify-between gap-4`}>
          <Link href={ar ? "/ar" : "/"} className={`flex shrink-0 items-center gap-2.5 rounded p-1 ${focus}`} aria-label="HAJIB.AI">
            <Doorway size={22} />
            <Wordmark className="h-[16px] w-auto text-ink" />
          </Link>
          <nav className="flex items-center gap-1 text-sm text-neutral-600 sm:gap-2">
            <Link href={`${ar ? "/for" : "/ar/for"}/${ind.slug}`} lang={ar ? "en" : "ar"} className={`inline-flex h-11 items-center rounded-full px-3 hover:text-ink ${focus}`}>{u.other}</Link>
            <Link href="/login" className={`hidden h-11 items-center rounded-full px-3 font-medium text-ink hover:text-ink sm:inline-flex ${focus}`}>{u.signIn}</Link>
            <Link href="/signup" className={`inline-flex h-11 items-center rounded-full bg-ink px-4 font-semibold text-white hover:bg-ink-2 ${focus}`}>{u.start}</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className={`${wrap} grid items-center gap-12 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:pb-24`}>
          <div className="hj-enter">
            <p className="inline-flex items-center gap-2 rounded-full bg-mint px-3 py-1 text-sm font-medium text-mint-ink">
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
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
            <p className="mt-4 text-sm font-medium text-neutral-700">{u.noCard}</p>
            <p className="mt-2 text-sm text-neutral-600">{u.honest}</p>
          </div>

          <figure id="demo" className="relative scroll-mt-24 overflow-hidden rounded-3xl bg-ink p-6 text-white sm:p-8">
            <div className="relative flex items-center gap-4">
              <Doorway size={44} bar="#0A1A1F" />
              <h2 className="text-xl font-semibold">{u.demoTitle}</h2>
            </div>
            <p className="relative mt-2 text-sm text-white/70">{ind.demo ? u.demoBody : u.demoNone}</p>
            <div className="relative mt-6">
              {ind.demo ? (
                <TestCall tone="dark" locale={locale} demo={ind.slug} label={u.demoTitle} />
              ) : (
                <Link href={`${base}/${demoFallback.slug}#demo`} className="inline-flex h-11 items-center rounded-xl bg-white px-5 text-sm font-semibold text-ink hover:bg-neutral-100">
                  {u.demoLink}
                </Link>
              )}
            </div>
            <ol className="relative mt-8 space-y-3" aria-label={u.sample}>
              {c.sample.map(([who, text], i) => (
                <li key={i} className={`flex ${who === "caller" ? "justify-end" : "justify-start"}`}>
                  <p
                    dir="auto"
                    className={`max-w-[85%] px-4 py-2.5 text-[15px] leading-relaxed ${who === "caller" ? "rounded-2xl rounded-se-md bg-white/10 text-white" : "rounded-2xl rounded-ss-md bg-teal-500/15 text-teal-100"}`}
                  >
                    <span className="mb-0.5 block text-[11px] font-medium opacity-60">{who === "caller" ? u.caller : u.hajib}</span>
                    {text}
                  </p>
                </li>
              ))}
            </ol>
          </figure>
        </section>

        <section className="bg-sand">
          <div className={`${wrap} grid gap-12 py-16 sm:py-24 lg:grid-cols-[0.8fr_1.2fr]`}>
            <div>
              <h2 className={h2}>{u.asks}</h2>
              <ul className="mt-6 flex flex-wrap gap-2">
                {c.asks.map((q) => (
                  <li key={q} className="rounded-full bg-white px-4 py-2 text-[15px]" dir="auto">&ldquo;{q}&rdquo;</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className={h2}>{u.does}</h2>
              <dl className="mt-6 grid gap-6 sm:grid-cols-2">
                {c.does.map(([name, text]) => (
                  <div key={name} className="border-t border-sand-2 pt-4">
                    <dt className="font-semibold">{name}</dt>
                    <dd className={`mt-1 text-[15px] ${body}`}>{text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 py-16 sm:py-24">
          <div className={wrap}>
            <h2 className={h2}>{u.plans}</h2>
            <p className={`mt-3 max-w-2xl text-lg ${body}`}>{u.plansSub}</p>
            <div className="mt-10">
              <PlanCards locale={locale} action={(plan) => <Link href={`/signup?plan=${plan}`} className={`${primary} w-full`}>{u.cta}</Link>} />
            </div>
          </div>
        </section>

        <section className={`${wrap} py-16 sm:py-24`}>
          <h2 className={h2}>{u.faq}</h2>
          <dl className="mt-8 grid gap-6 lg:grid-cols-2">
            {c.faq.map(([q, a]) => (
              <div key={q} className="rounded-2xl border border-line p-5">
                <dt className="font-semibold">{q}</dt>
                <dd className={`mt-2 text-[15px] ${body}`}>{a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="px-4 pb-10 sm:px-8"><div className="mx-auto max-w-6xl rounded-3xl bg-ink text-white">
          <div className="flex flex-wrap items-center justify-between gap-6 p-8 sm:p-14">
            <p className={ar ? "font-display-ar text-2xl font-bold" : "text-2xl font-semibold tracking-[-0.02em]"}>{u.closing}</p>
            <Link href="/signup" className={primary}>{u.cta}</Link>
          </div>
        </div></section>

        <nav aria-label={u.more} className={`${wrap} py-12`}>
          <h2 className="text-sm font-semibold text-neutral-600">{u.more}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {INDUSTRIES.filter((i) => i.slug !== ind.slug).map((i) => (
              <li key={i.slug}>
                <Link href={`${base}/${i.slug}`} className={`inline-flex h-11 items-center rounded-full border border-line px-4 text-sm hover:border-neutral-300 ${focus}`}>{i[locale].name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </div>
  );
}
