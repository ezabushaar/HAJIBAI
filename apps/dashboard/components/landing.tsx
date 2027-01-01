import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { Doorway } from "@/components/doorway";
import { TestCall } from "@/components/test-call";
import { INDUSTRIES } from "@/lib/industries";
import type { Locale } from "@/lib/landing-copy";
import type { PlanPrice } from "@/lib/server/stripe";
import { PlanCards } from "@/components/plan-cards";
import { PLAN_FAQ } from "@/lib/plan-faq";

// The public page, v6 identity: deep ink, signal teal, warm sand. The one bold thing is the
// doorway in the hero, where a visitor can talk to Hajib live. Every claim on this page is
// something HAJIB does today (see lib/industries.ts). The price is read from Stripe, never
// written here: plans come from lib/core/plans.ts, the one list Stripe prices match. Customer stories stay off until customers give written permission.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";
const btn = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 text-[15px] font-semibold transition-[transform,background-color] active:scale-[0.97] ${focus}`;
const primary = `${btn} bg-teal-500 text-[#04201B] hover:bg-teal-400`;
const quiet = `${btn} border border-line bg-white text-ink hover:border-neutral-300`;

const COPY = {
  en: {
    nav: { how: "How it works", industries: "Industries", pricing: "Pricing", other: "العربية", signIn: "Sign in", start: "Try it free" },
    h1: "Your phone, answered the way you would.",
    lead: "HAJIB answers your business line in English and Arabic, gives callers the answers you approved, and hands you the rest, ready to act on.",
    cta1: "Try it free",
    cta2: "Talk to Hajib now",
    noCard: "14 days free. No credit card. Cancel anytime.",
    keep: "Works with the number you already have: forward your line to your HAJIB number.",
    callEyebrow: "On every call",
    callTitle: "What Hajib does on a call.",
    callSub: "Everything here is in every plan.",
    calls: [
      ["Takes the message for you", "Name, number and what they need, emailed to you when the call ends. Urgent and upset callers are flagged."],
      ["Books the appointment", "Finds an open time in your Google Calendar and books it while the caller is still on the line."],
      ["Hands the call to you", "A warm transfer: Hajib tells your team who is calling and why before it connects them."],
      ["Knows your business", "Your hours, prices, menu and policies. It answers only from what you approved."],
      ["Speaks English and Arabic", "It switches when the caller does, with 18 voices including Saudi, Gulf, Levantine and Syrian Arabic."],
      ["Calls customers back", "Missed someone? Hajib can call them back for you, from the same calls in your plan."],
    ],
    demoTitle: "Talk to Hajib now",
    demoBody: "A live AI call to a sample restaurant, in your browser. No sign-up.",
    demoMore: "Try it for another business",
    sampleLabel: "Sample call, written for this page",
    caller: "Caller",
    indEyebrow: "Built for how you already work",
    indTitle: "Businesses that live on the phone.",
    indAll: "All industries",
    arEyebrow: "Arabic is not an add-on",
    arTitle: "Your callers speak Arabic. So does HAJIB.",
    arLead: "Callers talk in the language they are comfortable in, and Hajib switches in the same call. The whole dashboard works in Arabic, right to left.",
    callerSaid: "Caller said",
    youRead: "You read",
    youReadText: "Asked for Jumuah times. Answered in Arabic.",
    howEyebrow: "How it works",
    howTitle: "Ready in one sitting.",
    steps: [
      ["Teach it your business", "Greeting, hours and your top questions. You approve every answer it gives."],
      ["Hear it first", "Talk to it in your browser before any caller does."],
      ["Pick a number and go", "A local number, connected for you. Nothing reaches callers until you say go."],
    ],
    promEyebrow: "Promises we keep",
    promTitle: "Trust is built into how it works.",
    promises: [
      ["Says it is an AI", "Every call starts honestly. Callers know they are talking to an AI assistant."],
      ["Only answers what you approved", "If the answer is not in what you approved, it takes a message instead of guessing."],
      ["Hands your team a clean note", "Every call ends with who called, what they need, and what to do next."],
      ["911 ready", "Team phone numbers can carry a registered 911 address."],
    ],
    priceEyebrow: "Pricing",
    priceTitle: "Simple plans. Pay by the call.",
    plansSub: "Start with a free trial, no card needed. Pick a plan when you are ready.",
    choose: "Start free trial",
    faqTitle: "Questions owners ask",
    faq: [
      ["Can I keep my current phone number?", "Yes. You get a new local number, and you forward your current line to it whenever you want Hajib to answer. Moving your existing number onto HAJIB is not available yet."],
      ["What happens when it does not know an answer?", "It takes a message and puts it in your inbox for your team."],
      ["Can I hear it before callers do?", "Yes. You can talk to it in your browser at any time, before or after it goes live."],
      ["Does it speak Arabic?", "Yes. It answers in English or Arabic and can switch in the same call."],
      ["Does it work with my calendar and CRM?", "Google Calendar for booking, HubSpot for contacts, and Zapier or Make for almost anything else."],
      ["Does it work with Claude or other AI assistants?", "Yes. Connect Claude, or any assistant that works with MCP, and ask who called today, read a call or mark a message done. Every plan includes it."],
    ],
    finalTitle: "Stop sending customers to voicemail.",
    terms: "Terms",
    privacy: "Privacy",
  },
  ar: {
    nav: { how: "كيف يعمل", industries: "القطاعات", pricing: "الأسعار", other: "English", signIn: "تسجيل الدخول", start: "جرّبه مجانًا" },
    h1: "هاتفك، يُردّ عليه كما تردّ أنت.",
    lead: "حاجب يردّ على خط عملك بالعربية والإنجليزية، ويجيب المتصلين بما وافقت عليه، ويسلّمك الباقي جاهزًا للتنفيذ.",
    cta1: "جرّبه مجانًا",
    cta2: "كلّم حاجب الآن",
    noCard: "١٤ يومًا مجانًا. بدون بطاقة ائتمان. ألغِ متى شئت.",
    keep: "يعمل مع رقمك الحالي: حوّل خطك إلى رقم حاجب.",
    callEyebrow: "في كل مكالمة",
    callTitle: "ماذا يفعل حاجب في المكالمة.",
    callSub: "كل هذا في كل الخطط.",
    calls: [
      ["يأخذ الرسالة عنك", "الاسم والرقم وما يحتاجه المتصل، تصلك بالبريد فور انتهاء المكالمة. المتصلون العاجلون والمنزعجون يُعلَّمون."],
      ["يحجز الموعد", "يجد وقتًا متاحًا في تقويم جوجل ويحجزه والمتصل ما زال على الخط."],
      ["يحوّل المكالمة إليك", "تحويل مع تعريف: يخبر حاجب فريقك من المتصل ولماذا قبل أن يوصله."],
      ["يعرف نشاطك", "ساعاتك وأسعارك وقائمتك وسياساتك. يجيب فقط مما اعتمدته."],
      ["يتكلم العربية والإنجليزية", "يغيّر اللغة حين يغيّرها المتصل، مع 18 صوتًا منها السعودية والخليجية والشامية والسورية."],
      ["يعاود الاتصال بعملائك", "فاتتك مكالمة؟ يتصل حاجب بالعميل عنك، من نفس مكالمات خطتك."],
    ],
    demoTitle: "كلّم حاجب الآن",
    demoBody: "مكالمة حقيقية مع مطعم تجريبي، من المتصفح مباشرة. بدون تسجيل.",
    demoMore: "جرّبه لنشاط آخر",
    sampleLabel: "مكالمة نموذجية كُتبت لهذه الصفحة",
    caller: "المتصل",
    indEyebrow: "مصمم لطريقة عملك",
    indTitle: "أنشطة تعيش على الهاتف.",
    indAll: "كل القطاعات",
    arEyebrow: "العربية ليست إضافة",
    arTitle: "عملاؤك يتحدثون العربية، وكذلك حاجب.",
    arLead: "يتحدث المتصل باللغة التي تريحه، ويبدّل حاجب في المكالمة نفسها. ولوحة التحكم كاملة بالعربية من اليمين إلى اليسار.",
    callerSaid: "قال المتصل",
    youRead: "تقرأ أنت",
    youReadText: "سأل عن موعد صلاة الجمعة. أُجيب بالعربية.",
    howEyebrow: "كيف يعمل",
    howTitle: "جاهز في جلسة واحدة.",
    steps: [
      ["عرّفه بنشاطك", "الترحيب والمواعيد وأكثر الأسئلة. توافق على كل إجابة يقدمها."],
      ["اسمعه أولًا", "كلّمه من المتصفح قبل أي متصل."],
      ["اختر رقمك وابدأ", "رقم محلي يُربط لك. لا شيء يصل للمتصل قبل موافقتك."],
    ],
    promEyebrow: "وعود نفي بها",
    promTitle: "الثقة جزء من طريقة عمله.",
    promises: [
      ["يقول إنه مساعد ذكي", "تبدأ كل مكالمة بصدق. يعرف المتصل أنه يتحدث مع مساعد ذكي."],
      ["يجيب فقط بما وافقت عليه", "إن لم تكن الإجابة ضمن ما وافقت عليه، يأخذ رسالة بدل التخمين."],
      ["يسلّم فريقك ملاحظة واضحة", "تنتهي كل مكالمة بمن اتصل، وماذا يريد، وما الخطوة التالية."],
      ["جاهز لـ ٩١١", "أرقام هاتف الفريق يمكن أن تحمل عنوانًا مسجلًا لـ ٩١١."],
    ],
    priceEyebrow: "الأسعار",
    priceTitle: "خطط بسيطة. ادفع حسب المكالمات.",
    plansSub: "ابدأ بتجربة مجانية بدون بطاقة. اختر خطتك لما تكون جاهز.",
    choose: "ابدأ التجربة المجانية",
    faqTitle: "أسئلة يطرحها أصحاب الأعمال",
    faq: [
      ["هل أستطيع الاحتفاظ برقمي الحالي؟", "نعم. تحصل على رقم محلي جديد، وتحوّل خطك الحالي إليه متى أردت أن يرد حاجب. نقل رقمك الحالي إلى حاجب غير متاح بعد."],
      ["ماذا يحدث حين لا يعرف الإجابة؟", "يأخذ رسالة ويضعها في صندوق الوارد لفريقك."],
      ["هل أستطيع سماعه قبل المتصلين؟", "نعم. تستطيع التحدث معه من المتصفح في أي وقت، قبل التفعيل وبعده."],
      ["هل يتحدث العربية؟", "نعم. يجيب بالعربية أو الإنجليزية ويمكنه التبديل في المكالمة نفسها."],
      ["هل يعمل مع التقويم وأنظمة العملاء؟", "تقويم جوجل للحجز، وهب سبوت لجهات الاتصال، وزابير أو ميك لأي شيء آخر تقريبًا."],
      ["هل يعمل مع كلود أو مساعدات الذكاء الاصطناعي الأخرى؟", "نعم. اربط كلود، أو أي مساعد يعمل مع بروتوكول إم سي بي، واسأله من اتصل اليوم أو اقرأ مكالمة أو علّم رسالة كمنجزة. مشمول في كل الخطط."],
    ],
    finalTitle: "لا ترسل زبائنك للبريد الصوتي.",
    terms: "الشروط",
    privacy: "الخصوصية",
  },
} as const;

export function Landing({ locale }: { locale: Locale; price?: PlanPrice | null }) {
  const t = COPY[locale];
  const ar = locale === "ar";
  const base = ar ? "/ar" : "";
  const wrap = "mx-auto w-full max-w-6xl px-5 sm:px-8";
  const h1 = ar
    ? "font-display-ar font-bold leading-[1.3] text-[clamp(2.3rem,5.4vw,4rem)]"
    : "font-semibold leading-[1.03] tracking-[-0.04em] text-[clamp(2.6rem,6vw,4.6rem)]";
  const h2 = ar
    ? "font-display-ar font-bold leading-[1.35] text-[clamp(1.7rem,3vw,2.5rem)]"
    : "font-semibold leading-[1.1] tracking-[-0.03em] text-[clamp(1.9rem,3.4vw,2.6rem)]";
  const eyebrow = "text-sm font-semibold text-teal-700";
  const rest = INDUSTRIES.find((i) => i.slug === "restaurants")!;
  const featured = INDUSTRIES.slice(0, 6);

  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="bg-white text-ink">
      <header className="sticky top-0 z-40 border-b border-line/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href={ar ? "/ar" : "/"} className={`flex shrink-0 items-center gap-2.5 rounded p-1 ${focus}`} aria-label="HAJIB.AI">
            <Doorway size={22} />
            <Wordmark className="h-[16px] w-auto text-ink" />
          </Link>
          <nav className="hidden items-center gap-1 text-sm text-neutral-600 md:flex">
            {[["#how", t.nav.how], ["#industries", t.nav.industries], ["#pricing", t.nav.pricing]].map(([href, text]) => (
              <a key={href} href={href} className={`inline-flex h-11 items-center rounded-full px-3 hover:text-ink ${focus}`}>{text}</a>
            ))}
          </nav>
          <div className="flex items-center gap-1 text-sm sm:gap-2">
            <Link href={ar ? "/" : "/ar"} lang={ar ? "en" : "ar"} className={`inline-flex h-11 items-center rounded-full px-3 text-neutral-700 hover:text-ink ${focus}`}>{t.nav.other}</Link>
            <Link href="/login" className={`hidden h-11 items-center rounded-full px-3 text-neutral-700 hover:text-ink sm:inline-flex ${focus}`}>{t.nav.signIn}</Link>
            <Link href="/signup" className={`inline-flex h-11 items-center rounded-full bg-ink px-4 font-semibold text-white hover:bg-ink-2 ${focus}`}>{t.nav.start}</Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero: the promise on one side, the live doorway on the other. */}
        <section className={`${wrap} hj-enter grid items-center gap-10 pb-16 pt-12 sm:pt-16 lg:grid-cols-[1.05fr_1fr]`}>
          <div className="flex flex-col gap-6">
            <h1 className={h1}>{t.h1}</h1>
            <p className={`max-w-xl text-lg text-neutral-600 sm:text-xl ${ar ? "leading-[1.9]" : "leading-relaxed"}`}>{t.lead}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/signup" className={primary}>{t.cta1}</Link>
              <a href="#demo" className={quiet}>{t.cta2}</a>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-neutral-700">{t.noCard}</p>
              <p className="text-sm text-neutral-500">{t.keep}</p>
            </div>
          </div>

          <div id="demo" className="scroll-mt-24 overflow-hidden rounded-3xl bg-ink text-white">
            <div className="relative flex items-end justify-center gap-6 px-6 pt-8">
              <Doorway size={120} bar="#0A1A1F" />
              <div className="mb-3 flex flex-1 flex-col gap-2 text-[14px]" dir={ar ? "rtl" : "ltr"} lang={locale}>
                <span className="text-[12px] text-white/50">{t.sampleLabel}</span>
                {rest[locale].sample.slice(1, 3).map(([who, text], i) => (
                  <div key={i} className={`max-w-[34ch] rounded-2xl px-3.5 py-2.5 ${who === "caller" ? "self-start bg-white/10" : "self-end bg-teal-500/15 text-teal-100"}`}>
                    <span className="block text-[11px] text-white/50">{who === "caller" ? t.caller : ar ? "حاجب" : "Hajib"}</span>
                    {text}
                  </div>
                ))}
              </div>
            </div>
            <div className="border-t border-white/10 p-6" dir={ar ? "rtl" : "ltr"} lang={locale}>
              <p className="mb-4 text-sm leading-relaxed text-white/70">{t.demoBody}</p>
              <TestCall tone="dark" locale={locale} demo="restaurants" label={t.demoTitle} />
              <Link href={`${base}/for/clinics#demo`} className={`mt-4 inline-flex min-h-11 items-center rounded text-[14px] text-teal-300 underline-offset-4 hover:underline ${focus}`}>{t.demoMore}</Link>
            </div>
          </div>
        </section>

        {/* What happens on a call, plain white between the hero and the sand. */}
        <section className={`${wrap} py-20`}>
          <p className={eyebrow}>{t.callEyebrow}</p>
          <h2 className={`mt-2 max-w-2xl ${h2}`}>{t.callTitle}</h2>
          <p className="mt-3 text-lg text-neutral-600">{t.callSub}</p>
          <div className="mt-10 grid gap-x-10 gap-y-8 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-3">
            {t.calls.map(([a, b]) => (
              <div key={a}>
                <span className="text-[17px] font-semibold">{a}</span>
                <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-600">{b}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Industries on sand. */}
        <section id="industries" className="scroll-mt-20 bg-sand py-20">
          <div className={wrap}>
            <p className={eyebrow}>{t.indEyebrow}</p>
            <h2 className={`mt-2 max-w-2xl ${h2}`}>{t.indTitle}</h2>
            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((ind) => (
                <Link key={ind.slug} href={`${base}/for/${ind.slug}`} className={`group flex flex-col gap-3 rounded-2xl bg-white p-5 transition-colors hover:bg-white/70 ${focus}`}>
                  <span className="flex items-center gap-2.5 text-[15px] font-semibold">
                    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 text-teal-700" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={ind.icon} /></svg>
                    {ind[locale].name}
                  </span>
                  <span className="text-[15px] text-neutral-600">&ldquo;{ind[locale].asks[0]}&rdquo;</span>
                  <span className="mt-auto text-sm font-medium text-teal-700 group-hover:underline">{ind[locale].does[0][0]}</span>
                </Link>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              {INDUSTRIES.slice(6).map((ind) => (
                <Link key={ind.slug} href={`${base}/for/${ind.slug}`} className={`inline-flex h-11 items-center rounded-full border border-sand-2 bg-white/60 px-4 text-[15px] hover:bg-white ${focus}`}>{ind[locale].name}</Link>
              ))}
            </div>
          </div>
        </section>

        {/* Arabic on ink. */}
        <section className="bg-ink py-20 text-white">
          <div className={`${wrap} grid gap-10 lg:grid-cols-2 lg:items-center`}>
            <div>
              <p className="text-sm font-semibold text-teal-300">{t.arEyebrow}</p>
              <h2 className={`mt-2 ${h2}`}>{t.arTitle}</h2>
              <p className={`mt-4 max-w-xl text-lg text-white/70 ${ar ? "leading-[1.9]" : "leading-relaxed"}`}>{t.arLead}</p>
            </div>
            <div className="flex flex-col gap-4">
              <p lang="ar" dir="rtl" className="font-display-ar text-[clamp(1.8rem,3.4vw,2.8rem)] font-bold leading-[1.4] text-teal-300">هاتفك، يُردّ عليه كما تردّ أنت.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-white/5 p-4"><span className="block text-xs text-white/50">{t.callerSaid}</span><span lang="ar" dir="rtl" className="mt-1 block text-[15px]">متى صلاة الجمعة هذا الأسبوع؟</span></div>
                <div className="rounded-2xl bg-white/5 p-4"><span className="block text-xs text-white/50">{t.youRead}</span><span className="mt-1 block text-[15px]">{t.youReadText}</span></div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works: a real sequence, so it is numbered. */}
        <section id="how" className={`${wrap} scroll-mt-20 py-20`}>
          <p className={eyebrow}>{t.howEyebrow}</p>
          <h2 className={`mt-2 ${h2}`}>{t.howTitle}</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {t.steps.map(([a, b], i) => (
              <li key={a} className="flex flex-col gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-mint text-sm font-semibold text-mint-ink">{i + 1}</span>
                <span className="mt-2 text-lg font-semibold">{a}</span>
                <span className="text-[15px] leading-relaxed text-neutral-600">{b}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className={`${wrap} pb-20`}>
          <p className={eyebrow}>{t.promEyebrow}</p>
          <h2 className={`mt-2 ${h2}`}>{t.promTitle}</h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 border-t border-line pt-8 sm:grid-cols-2">
            {t.promises.map(([a, b]) => (
              <div key={a}>
                <span className="text-[17px] font-semibold">{a}</span>
                <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-600">{b}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 bg-sand py-20">
          <div className={wrap}>
            <p className={eyebrow}>{t.priceEyebrow}</p>
            <h2 className={`mt-2 max-w-xl ${h2}`}>{t.priceTitle}</h2>
            <p className="mt-3 max-w-2xl text-lg text-neutral-600">{t.plansSub}</p>
            <div className="mt-10">
              <PlanCards
                locale={locale}
                action={(plan) => (
                  <Link href={`/signup?plan=${plan}`} className={`${primary} w-full`}>{t.choose}</Link>
                )}
              />
            </div>
          </div>
        </section>

        <section className={`${wrap} max-w-3xl py-20`}>
          <h2 className={h2}>{t.faqTitle}</h2>
          <div className="mt-8 border-t border-line">
            {[...t.faq, ...PLAN_FAQ[locale]].map(([q, a]) => (
              <details key={q} className="hj-faq border-b border-line">
                <summary className={`flex min-h-14 items-center justify-between gap-4 py-3 text-[17px] font-medium ${focus}`}>
                  {q}
                  <span aria-hidden className="hj-plus text-2xl font-light text-neutral-400 transition-transform">+</span>
                </summary>
                <p className="pb-5 text-[15px] leading-relaxed text-neutral-600">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="px-4 pb-10 sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 rounded-3xl bg-ink p-8 text-white sm:p-14 lg:flex-row lg:items-center">
            <div className="flex items-center gap-5">
              <Doorway size={44} bar="#0A1A1F" />
              <h2 className={h2}>{t.finalTitle}</h2>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/signup" className={primary}>{t.cta1}</Link>
              <a href="#demo" className={`${btn} border border-white/25 hover:bg-white/10`}>{t.cta2}</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 pb-10 pt-6 text-sm text-neutral-500 sm:px-8">
        <span className="flex items-center gap-2"><Doorway size={16} />© Hajib LLC</span>
        <span className="flex gap-2">
          <Link href="/legal/terms" className={`inline-flex min-h-11 items-center rounded px-2 hover:text-ink ${focus}`}>{t.terms}</Link>
          <Link href="/legal/privacy" className={`inline-flex min-h-11 items-center rounded px-2 hover:text-ink ${focus}`}>{t.privacy}</Link>
        </span>
      </footer>
    </div>
  );
}
