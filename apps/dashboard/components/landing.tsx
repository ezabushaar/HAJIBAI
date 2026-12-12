import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { TestCall } from "@/components/test-call";
import { INDUSTRIES } from "@/lib/industries";
import type { Locale } from "@/lib/landing-copy";
import type { PlanPrice } from "@/lib/server/stripe";
import { PlanCards } from "@/components/plan-cards";

// The public page, product first: a short promise, then a wall of real-looking HAJIB screens.
// The wall is the one bold thing. Everything after it is short. Numbers on the wall are labelled
// "Sample". Plan prices come from lib/core/plans.ts, the one list Stripe prices are set to match.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const primary = `inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-500 px-6 text-[15px] font-semibold text-carbon transition-[transform,background-color] hover:bg-teal-400 active:scale-[0.98] ${focus}`;
const secondary = `inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-6 text-[15px] font-semibold text-carbon transition-colors hover:bg-neutral-50 ${focus}`;
const card = "rounded-2xl border border-neutral-200 bg-white p-5";

const COPY = {
  en: {
    nav: { product: "Product", industries: "Industries", pricing: "Pricing", other: "العربية", signIn: "Sign in", start: "Get started" },
    newTag: "New",
    newText: "Team phone with extensions and 911",
    l1: "Every call answered.",
    l2: "Every customer kept.",
    sub: "HAJIB.AI picks up your business line in English or Arabic, answers what you approved, and hands your team a clean note for the rest.",
    cta1: "Talk to Hajib now",
    cta2: "Get started",
    chips: ["English and Arabic", "Answers 24/7", "Says it is an AI", "911 ready"],
    demoTitle: "Talk to Hajib now",
    demoBody: "A live AI call to a sample restaurant, right in your browser. No sign-up.",
    demoMore: "Try it for another business",
    sample: "Sample",
    stepsTitle: "Live in four steps",
    steps: [
      ["Sign up", "Email sign-in, no password."],
      ["Teach it", "Greeting, hours and your top questions."],
      ["Pick a number", "A local number, connected for you."],
      ["Approve", "Nothing reaches callers until you say go."],
    ],
    industriesTitle: "Built for businesses that live on the phone",
    finalTitle: "Stop sending customers to voicemail.",
    per: "per",
    pending: "You see the price before anything is charged.",
    priceLine: "One plan. You see the price before you pay.",
    terms: "Terms",
    privacy: "Privacy",
    plansTitle: "Simple plans. Pick your minutes.",
    plansSub: "Start with a free trial, no card needed. Pick a plan when you are ready.",
    choose: "Start free trial",
  },
  ar: {
    nav: { product: "المنتج", industries: "القطاعات", pricing: "الأسعار", other: "English", signIn: "تسجيل الدخول", start: "ابدأ الآن" },
    newTag: "جديد",
    newText: "هاتف للفريق مع تحويلات و٩١١",
    l1: "كل مكالمة لها رد.",
    l2: "وكل زبون يبقى معك.",
    sub: "حاجب يرد على خط نشاطك بالعربي أو الإنجليزي، يجاوب بما وافقت عليه، ويعطي فريقك ملاحظة واضحة للباقي.",
    cta1: "كلّم حاجب الآن",
    cta2: "ابدأ الآن",
    chips: ["عربي وإنجليزي", "يرد ٢٤ ساعة", "يقول إنه مساعد ذكي", "جاهز لـ ٩١١"],
    demoTitle: "كلّم حاجب الآن",
    demoBody: "مكالمة حقيقية مع مطعم تجريبي، من المتصفح مباشرة. بدون تسجيل.",
    demoMore: "جرّبه لنشاط آخر",
    sample: "مثال",
    stepsTitle: "جاهز في أربع خطوات",
    steps: [
      ["سجّل", "دخول بالإيميل بدون كلمة مرور."],
      ["علّمه", "الترحيب والمواعيد وأكثر الأسئلة."],
      ["اختر رقمك", "رقم محلي يُربط لك تلقائياً."],
      ["وافق", "لا شيء يصل للمتصل قبل موافقتك."],
    ],
    industriesTitle: "مصمم للأنشطة اللي تعيش على الهاتف",
    finalTitle: "لا ترسل زبائنك للبريد الصوتي.",
    per: "لكل",
    pending: "تشوف السعر قبل أي دفع.",
    priceLine: "خطة واحدة. تشوف السعر قبل الدفع.",
    terms: "الشروط",
    privacy: "الخصوصية",
    plansTitle: "خطط بسيطة. اختر دقائقك.",
    plansSub: "ابدأ بتجربة مجانية بدون بطاقة. اختر خطتك لما تكون جاهز.",
    choose: "ابدأ التجربة المجانية",
  },
} as const;

const HOURS = [20, 35, 55, 40, 30, 45, 60, 80, 100, 92, 70, 50, 38, 25];
const WEEK: Array<[string, string, boolean]> = [
  ["Mon", "11 AM - 10 PM", true],
  ["Tue", "11 AM - 10 PM", true],
  ["Wed", "11 AM - 10 PM", true],
  ["Thu", "11 AM - 10 PM", true],
  ["Fri", "11 AM - 11 PM", true],
  ["Sat", "12 PM - 11 PM", true],
  ["Sun", "Closed", false],
];
const MESSAGES = [
  { i: "LH", n: "Layla H.", t: "Catering for 40, call back tomorrow", c: "bg-teal-50 text-teal-800" },
  { i: "O", n: "Omar", t: "2 shawarma plates, pickup 7:00", c: "bg-blue-50 text-blue-800" },
  { i: "ع", n: "عبدالله", t: "يسأل عن صينية المشاوي العائلية", c: "bg-orange-50 text-orange-800" },
  { i: "SK", n: "Sara K.", t: "Allergy question for the manager", c: "bg-neutral-100 text-neutral-700" },
];
const ANSWERS = [
  { q: "Are you open Sunday?", a: "Closed Sundays.", ok: true },
  { q: "Do you deliver?", a: "Within 5 miles, after 4 PM.", ok: true },
  { q: "Is the meat halal?", a: "Waiting for your answer", ok: false },
  { q: "Do you cater?", a: "Takes a message for the manager.", ok: true },
];
const TEAM = [
  { i: "S", n: "Sara", r: "Front desk", x: "104", c: "bg-green-500" },
  { i: "Y", n: "Yusuf", r: "Manager", x: "101", c: "bg-green-500" },
  { i: "N", n: "Nadia", r: "Catering", x: "107", c: "bg-amber-500" },
  { i: "M", n: "Mo", r: "Kitchen", x: "110", c: "bg-neutral-400" },
];

function SampleTag({ text }: { text: string }) {
  return <span className="text-xs font-normal text-neutral-500">{text}</span>;
}

// The wall: the product as the picture. Left to right on every language, like a screenshot.
function ProductWall({ sample, demo }: { sample: string; demo: React.ReactNode }) {
  return (
    <div dir="ltr" lang="en" className="relative mx-auto max-w-[1400px] px-4 sm:px-6">
      <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* column 1 */}
        <div className="hidden flex-col gap-4 md:flex lg:mt-10">
          <div className={`${card} flex flex-col gap-4`}>
            <div className="flex justify-between text-sm font-semibold">Today <SampleTag text={sample} /></div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ["Calls answered", "48", ""],
                ["Missed", "0", "text-teal-600"],
                ["Messages", "11", ""],
                ["Urgent", "1", "text-red-600"],
              ].map(([k, v, c]) => (
                <div key={k}>
                  <div className="text-xs text-neutral-500">{k}</div>
                  <div className={`text-3xl font-bold tabular-nums ${c}`}>{v}</div>
                </div>
              ))}
            </div>
            <div aria-hidden className="flex h-16 items-end gap-1">
              {HOURS.map((v, i) => (
                <span key={i} className={`flex-1 rounded-t ${i === 8 ? "bg-teal-500" : "bg-teal-100"}`} style={{ height: `${v}%` }} />
              ))}
            </div>
          </div>
          <div className={`${card} flex flex-col gap-3`}>
            <div className="text-sm font-semibold">Your number</div>
            <div className="font-mono text-2xl">(317) 555-0142</div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-teal-50 px-2.5 py-1 font-semibold text-teal-800">Live</span>
              <span className="rounded-full bg-neutral-100 px-2.5 py-1">Indianapolis</span>
              <span className="rounded-full bg-neutral-100 px-2.5 py-1">911 registered</span>
            </div>
          </div>
          <div className={`${card} flex flex-col gap-2.5`}>
            <div className="text-sm font-semibold">Hours</div>
            {WEEK.map(([d, h, on]) => (
              <div key={d} className="flex items-center justify-between text-[13px]">
                <span className="w-10 text-neutral-500">{d}</span>
                <span className="flex-1 text-neutral-700">{h}</span>
                <span aria-hidden className={`relative h-[18px] w-[30px] rounded-full ${on ? "bg-teal-500" : "bg-neutral-300"}`}>
                  <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white ${on ? "right-0.5" : "left-0.5"}`} />
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* column 2: the real demo sits here */}
        <div className="flex flex-col gap-4">
          {demo}
          <div className={`${card} flex flex-col`}>
            <div className="mb-2 flex justify-between text-sm font-semibold">Messages <SampleTag text={sample} /></div>
            {MESSAGES.map((m) => (
              <div key={m.n} className="flex gap-2.5 border-t border-neutral-100 py-2.5">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${m.c}`}>{m.i}</span>
                <div className="flex min-w-0 flex-col">
                  <span className="text-[13px] font-semibold">{m.n}</span>
                  <span dir="auto" className="truncate text-[13px] text-neutral-500">{m.t}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* column 3 */}
        <div className="flex flex-col gap-4 lg:mt-16">
          <div className={`${card} flex flex-col items-center gap-3`}>
            <div className="flex w-full justify-between text-sm font-semibold">Calls by language <SampleTag text={sample} /></div>
            <svg role="img" aria-label="Sample: 62 percent English, 38 percent Arabic" width="150" height="150" viewBox="0 0 42 42">
              <circle cx="21" cy="21" r="15.9" fill="none" stroke="#f2f4f7" strokeWidth="5" />
              <circle cx="21" cy="21" r="15.9" fill="none" stroke="#0b1015" strokeWidth="5" strokeDasharray="62 38" strokeDashoffset="25" />
              <circle cx="21" cy="21" r="15.9" fill="none" stroke="#00b89c" strokeWidth="5" strokeDasharray="38 62" strokeDashoffset="63" />
            </svg>
            <div className="flex gap-4 text-[13px]">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-carbon" />English 62%</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-teal-500" />Arabic 38%</span>
            </div>
          </div>
          <div className={`${card} flex flex-col`}>
            <div className="mb-2 text-sm font-semibold">Approved answers</div>
            {ANSWERS.map((a) => (
              <div key={a.q} className="flex items-center justify-between gap-2.5 border-t border-neutral-100 py-2">
                <div className="flex flex-col">
                  <span className="text-[13px] font-semibold">{a.q}</span>
                  <span className="text-xs text-neutral-500">{a.a}</span>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${a.ok ? "bg-teal-50 text-teal-800" : "bg-amber-100 text-amber-900"}`}>{a.ok ? "Approved" : "Needs you"}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
            <span className="hj-pulse mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-red-600" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-red-900">Urgent: water heater leak</span>
              <span className="text-[13px] text-red-700">Mike R. · texted to on-call tech · 2:14 AM</span>
            </div>
          </div>
        </div>

        {/* column 4 */}
        <div className="hidden flex-col gap-4 lg:mt-5 lg:flex">
          <div className={`${card} flex flex-col gap-3`}>
            <div className="flex justify-between text-sm font-semibold">Team phone <span className="text-xs font-normal text-neutral-500">4 people</span></div>
            {TEAM.map((p) => (
              <div key={p.x} className="flex items-center gap-2.5">
                <span className="relative flex h-[34px] w-[34px] items-center justify-center rounded-full bg-neutral-100 text-[13px] font-semibold">
                  {p.i}
                  <span className={`absolute -bottom-px -right-px h-2.5 w-2.5 rounded-full border-2 border-white ${p.c}`} />
                </span>
                <div className="flex flex-1 flex-col">
                  <span className="text-[13px] font-semibold">{p.n}</span>
                  <span className="text-xs text-neutral-500">{p.r}</span>
                </div>
                <span className="font-mono text-[13px] text-neutral-600">{p.x}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-3 rounded-2xl bg-carbon p-5 text-white">
            <div className="text-center font-mono text-2xl tracking-[0.06em]">104</div>
            <div aria-hidden className="grid grid-cols-3 gap-2">
              {"123456789*0#".split("").map((k) => (
                <span key={k} className="flex h-11 items-center justify-center rounded-lg bg-white/[0.07] font-mono">{k}</span>
              ))}
            </div>
            <span className="flex h-11 items-center justify-center rounded-full bg-teal-500 text-[15px] font-semibold text-carbon">Call Sara, ext. 104</span>
          </div>
          <div lang="ar" dir="rtl" className={`${card} flex flex-col gap-2`}>
            <span className="text-[13px] text-neutral-500">مكالمة بالعربي · الآن</span>
            <span className="text-[15px]">&quot;متى تسكرون الليلة؟&quot;</span>
            <span className="text-sm font-semibold text-teal-700">حاجب: مفتوحين لحد الساعة ١٠ الليلة.</span>
          </div>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-48 bg-gradient-to-b from-white/0 to-white lg:block" />
    </div>
  );
}

// `price` (the single Stripe price) is no longer shown: the plans come from lib/core/plans.ts.
export function Landing({ locale }: { locale: Locale; price?: PlanPrice | null }) {
  const t = COPY[locale];
  const ar = locale === "ar";
  const base = ar ? "/ar" : "";
  const wrap = "mx-auto max-w-6xl px-5 sm:px-8";
  const h1 = ar
    ? "font-display-ar font-bold leading-[1.3] text-[clamp(2.4rem,6vw,4.5rem)]"
    : "font-bold leading-[1.02] tracking-[-0.045em] text-[clamp(2.75rem,7vw,5.25rem)]";
  const h2 = ar
    ? "font-display-ar font-bold leading-[1.3] text-[clamp(1.75rem,3.2vw,2.75rem)]"
    : "font-bold leading-[1.08] tracking-[-0.035em] text-[clamp(2rem,3.8vw,2.75rem)]";

  const demo = (
    <div id="demo" className="scroll-mt-24 rounded-2xl bg-carbon p-5 text-white" dir={ar ? "rtl" : "ltr"} lang={locale}>
      <div className="flex items-center justify-between text-[13px] text-white/60">
        <span className="flex items-center gap-2"><span className="hj-pulse h-2 w-2 rounded-full bg-teal-400" />{t.demoTitle}</span>
      </div>
      <div aria-hidden className="my-4 flex h-9 items-center gap-1">
        {Array.from({ length: 22 }, (_, i) => (
          <span key={i} className="hj-voice-bar h-8 flex-1 rounded-sm bg-teal-400" style={{ animationDelay: `${((i * 0.09) % 1.6).toFixed(2)}s` }} />
        ))}
      </div>
      <p className="mb-4 text-sm leading-relaxed text-white/75">{t.demoBody}</p>
      <TestCall tone="dark" locale={locale} demo="restaurants" label={t.demoTitle} />
      <Link href={`${base}/for/clinics#demo`} className={`mt-4 inline-block rounded text-[13px] text-teal-300 underline-offset-4 hover:underline ${focus}`}>{t.demoMore}</Link>
    </div>
  );

  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="bg-white text-carbon">
      <header className="sticky top-0 z-40 border-b border-neutral-100 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-5 sm:px-8">
          <Link href={ar ? "/ar" : "/"} className={`shrink-0 rounded p-1 ${focus}`} aria-label="HAJIB.AI">
            <Wordmark className="h-[18px] w-auto text-carbon" />
          </Link>
          <nav className="hidden items-center gap-1 text-sm text-neutral-600 md:flex">
            {[
              ["#demo", t.nav.product],
              ["#industries", t.nav.industries],
              ["#pricing", t.nav.pricing],
            ].map(([href, text]) => (
              <a key={href} href={href} className={`inline-flex h-9 items-center rounded-full px-3 hover:bg-neutral-100 hover:text-carbon ${focus}`}>{text}</a>
            ))}
          </nav>
          <div className="flex items-center gap-1 text-sm sm:gap-2">
            <Link href={ar ? "/" : "/ar"} lang={ar ? "en" : "ar"} className={`inline-flex h-9 items-center rounded-full border border-neutral-200 px-3 hover:bg-neutral-50 ${focus}`}>{t.nav.other}</Link>
            <Link href="/login" className={`hidden h-9 items-center rounded-full px-3 text-neutral-600 hover:text-carbon sm:inline-flex ${focus}`}>{t.nav.signIn}</Link>
            <Link href="/signup" className={`inline-flex h-9 items-center rounded-full bg-carbon px-4 font-semibold text-white hover:bg-graphite ${focus}`}>{t.nav.start}</Link>
          </div>
        </div>
      </header>

      <main>
        <section className={`${wrap} hj-enter flex flex-col items-center gap-6 pb-14 pt-14 text-center sm:pt-20`}>
          <a href="#demo" className={`inline-flex items-center gap-2 rounded-full border border-neutral-200 py-1.5 pe-3.5 ps-2 text-sm text-neutral-700 hover:bg-neutral-50 ${focus}`}>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">{t.newTag}</span>
            {t.newText}
          </a>
          <h1 className={h1}>
            {t.l1}
            <br />
            <span className="text-teal-600">{t.l2}</span>
          </h1>
          <p className={`max-w-2xl text-lg text-neutral-600 sm:text-xl ${ar ? "leading-[1.9]" : "leading-relaxed"}`}>{t.sub}</p>
          <div className="mt-1 flex flex-wrap justify-center gap-3">
            <a href="#demo" className={primary}>
              <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              {t.cta1}
            </a>
            <Link href="/signup" className={secondary}>{t.cta2}</Link>
          </div>
          <ul className="mt-2 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-neutral-500">
            {t.chips.map((c) => (
              <li key={c} className="flex items-center gap-2"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" />{c}</li>
            ))}
          </ul>
        </section>

        <section aria-label={t.nav.product} className="pb-16">
          <ProductWall sample={t.sample} demo={demo} />
        </section>

        <section className={`${wrap} pb-20`}>
          <h2 className={`text-center ${h2}`}>{t.stepsTitle}</h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {t.steps.map(([a, b], i) => (
              <li key={a} className="flex flex-col gap-2.5 rounded-2xl bg-neutral-50 p-6">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-carbon text-sm font-semibold text-white">{i + 1}</span>
                <span className="text-lg font-semibold">{a}</span>
                <span className="text-[15px] leading-relaxed text-neutral-600">{b}</span>
              </li>
            ))}
          </ol>
        </section>

        <section id="industries" className={`${wrap} scroll-mt-24 pb-20`}>
          <h2 className={`text-center ${h2}`}>{t.industriesTitle}</h2>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            {INDUSTRIES.map((ind) => (
              <Link key={ind.slug} href={`${base}/for/${ind.slug}`} className={`inline-flex h-11 items-center rounded-full border border-neutral-200 px-4 text-[15px] hover:border-neutral-300 hover:bg-neutral-50 ${focus}`}>
                {ind[locale].name}
              </Link>
            ))}
          </div>
        </section>

        <section id="pricing" className={`${wrap} scroll-mt-24 pb-16`}>
          <h2 className={h2}>{t.plansTitle}</h2>
          <p className="mt-2 max-w-2xl text-lg text-neutral-600">{t.plansSub}</p>
          <div className="mt-8">
            <PlanCards
              locale={locale}
              action={(plan) => (
                <Link href={`/signup?plan=${plan}`} className={`inline-flex h-12 w-full items-center justify-center rounded-full bg-teal-500 px-6 text-[15px] font-semibold text-carbon hover:bg-teal-400 ${focus}`}>
                  {t.choose}
                </Link>
              )}
            />
          </div>
        </section>

        <section className="px-4 pb-10 sm:px-8">
          <div className="mx-auto flex max-w-[1400px] flex-col items-start justify-between gap-8 rounded-[28px] bg-carbon p-8 text-white sm:p-14 lg:flex-row lg:items-center">
            <div className="flex flex-col gap-3">
              <h2 className={h2}>{t.finalTitle}</h2>
              <p className="text-lg text-white/70">{t.plansSub}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <a href="#demo" className={primary}>{t.cta1}</a>
              <Link href="/signup" className={`inline-flex h-12 items-center rounded-xl border border-white/25 px-6 text-[15px] font-semibold hover:bg-white/10 ${focus}`}>{t.cta2}</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1400px] justify-between px-5 pb-10 pt-6 text-sm text-neutral-500 sm:px-8">
        <span>© HAJIB.AI</span>
        <span className="flex gap-6">
          <Link href="/legal/terms" className={`rounded hover:text-carbon ${focus}`}>{t.terms}</Link>
          <Link href="/legal/privacy" className={`rounded hover:text-carbon ${focus}`}>{t.privacy}</Link>
        </span>
      </footer>
    </div>
  );
}
