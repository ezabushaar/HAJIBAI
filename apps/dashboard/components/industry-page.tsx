import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { Doorway } from "@/components/doorway";
import { TestCall } from "@/components/test-call";
import { INDUSTRIES, type Industry } from "@/lib/industries";
import { PLANS, dollars } from "@/lib/core/plans";
import { PLAN_FAQ } from "@/lib/plan-faq";

// Industry pages, v3 (the clinic layout from the design canvas): a calm sand page with one
// business's day of calls, what Hajib handles, a plain "what it will not do" list, the same plans
// as everyone, and questions. Every call shown is a written example and says so.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
const dark = `inline-flex min-h-[54px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ink px-6 text-base font-bold text-white transition-[transform,background-color] hover:bg-ink-2 active:scale-[0.97] ${focus}`;
const line = `inline-flex min-h-[54px] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-ink px-6 text-base font-semibold text-ink transition-colors hover:bg-white/60 ${focus}`;

const TIMES = { en: ["8:02 AM", "10:40 AM", "12:30 PM", "6:15 PM"], ar: ["٨:٠٢ ص", "١٠:٤٠ ص", "١٢:٣٠ م", "٦:١٥ م"] };

const UI = {
  en: {
    other: "العربية", signIn: "Sign in", start: "Try it free", for: "for",
    cta: "Try it free for 14 days", sampleCta: "Call a sample business",
    dayTitle: "A day of calls, and what Hajib does with each.",
    dayNote: "Written examples, not recordings.",
    what: "Answered from what you approved, or passed to your team as a note.",
    sample: "One full call", hajib: "Hajib", caller: "Caller", written: "Written example, not a recording.",
    handles: "What Hajib handles for you.",
    limitsTitle: "What it will not do.", limitsSub: "Read this before you set it up.",
    limits: [
      ["Not an emergency line.", "Callers with an emergency are told to hang up and call 911. Hajib does not call for help."],
      ["Only what you approved.", "It answers from the information you approved. Anything else becomes a message for your team."],
      ["Always says it is an AI.", "Every call starts with Hajib saying it is an AI assistant."],
    ],
    plansTitle: "Same plans as everyone. Pay by the call.",
    calls: (n: number) => `${n} calls a month`, mo: "/mo",
    planNames: { lite: "Lite", starter: "Starter", growth: "Growth", pro: "Pro" },
    plansNote: "Every plan has every feature. Calls under 10 seconds are free. Run out and calls are still answered, with Hajib taking messages. Free trial: 14 days or 50 calls, whichever comes first, no card.",
    how: "How calls are counted",
    demoTitle: "Hear it for yourself.", demoBody: "Call a made-up business from your browser and ask anything a customer would. No sign-up.", demoBtn: "Talk to Hajib now", demoOther: "This industry has no live sample yet. Try the restaurant.",
    faq: "Questions.", closing: "Let the next call go to Hajib, not voicemail.", more: "Other industries", made: "HAJIB.AI is made by Hajib LLC, Indianapolis.",
  },
  ar: {
    other: "English", signIn: "تسجيل الدخول", start: "جرّبه مجانًا", for: "لـ",
    cta: "جرّبه مجانًا ١٤ يومًا", sampleCta: "اتصل بنشاط تجريبي",
    dayTitle: "يوم من المكالمات، وما يفعله حاجب في كل منها.",
    dayNote: "أمثلة مكتوبة وليست تسجيلات.",
    what: "يجيب مما اعتمدته، أو يسلّمه لفريقك كملاحظة.",
    sample: "مكالمة كاملة", hajib: "حاجب", caller: "المتصل", written: "مثال مكتوب وليس تسجيلًا.",
    handles: "ما يتولاه حاجب عنك.",
    limitsTitle: "ما لن يفعله.", limitsSub: "اقرأ هذا قبل أن تجهّزه.",
    limits: [
      ["ليس خط طوارئ.", "يُطلب من المتصل في حالة الطوارئ إنهاء المكالمة والاتصال بـ 911. حاجب لا يطلب المساعدة بنفسه."],
      ["فقط ما اعتمدته.", "يجيب من المعلومات التي اعتمدتها، وأي شيء آخر يصير رسالة لفريقك."],
      ["يقول دائمًا إنه ذكاء اصطناعي.", "تبدأ كل مكالمة بأن يقول حاجب إنه مساعد ذكي."],
    ],
    plansTitle: "نفس الخطط للجميع. تدفع حسب المكالمات.",
    calls: (n: number) => `${n.toLocaleString("ar-EG")} مكالمة في الشهر`, mo: " شهريًا",
    planNames: { lite: "البداية", starter: "الأساسية", growth: "النمو", pro: "الاحترافية" },
    plansNote: "كل الميزات في كل خطة. ما دون ١٠ ثوانٍ مجاني. وإذا نفد رصيدك يستمر الرد ويأخذ حاجب رسائل. التجربة المجانية: ١٤ يومًا أو ٥٠ مكالمة، أيهما أسبق، بدون بطاقة.",
    how: "كيف تُحسب المكالمات",
    demoTitle: "اسمعه بنفسك.", demoBody: "اتصل بنشاط تجريبي من متصفحك واسأل أي شيء يسأله العميل. بدون تسجيل.", demoBtn: "كلّم حاجب الآن", demoOther: "لا يوجد نشاط تجريبي لهذا القطاع بعد. جرّب المطعم.",
    faq: "أسئلة.", closing: "المكالمة القادمة لحاجب، لا للبريد الصوتي.", more: "قطاعات أخرى", made: "حاجب من شركة Hajib LLC، إنديانابوليس.",
  },
};

// Extra limits for industries where a wrong answer costs more.
const EXTRA: Partial<Record<Industry["slug"], { en: [string, string][]; ar: [string, string][] }>> = {
  clinics: {
    en: [["No medical advice.", "It does not diagnose, suggest treatment or say whether something is serious. It offers the next open time or passes the call to your staff."], ["Not HIPAA compliant today.", "It asks for a name, a number and a short reason for the visit, and calls are transcribed. Your practice may treat that as health information. Check your own requirements before going live."]],
    ar: [["بدون نصائح طبية.", "لا يشخّص ولا يقترح علاجًا ولا يحكم على خطورة الحالة. يعرض أقرب موعد أو يحوّل المكالمة لفريقك."], ["غير متوافق مع HIPAA حاليًا.", "يسأل عن الاسم والرقم وسبب مختصر للزيارة، وتُكتب المكالمات نصًا. قد تعتبر عيادتك ذلك معلومات صحية، فراجع متطلباتك قبل التشغيل."]],
  },
  "law-firms": {
    en: [["No legal advice.", "It collects the new client's details for an attorney and does not comment on their case."]],
    ar: [["بدون استشارة قانونية.", "يجمع بيانات العميل الجديد للمحامي ولا يعلّق على قضيته."]],
  },
  masjids: {
    en: [["No religious rulings.", "It shares only the information you approved and passes questions for the Imam to your team."]],
    ar: [["بدون فتاوى.", "يشارك فقط المعلومات التي اعتمدتها، ويحوّل أسئلة الإمام لفريقك."]],
  },
};

export function IndustryPage({ ind, locale }: { ind: Industry; locale: "en" | "ar" }) {
  const u = UI[locale];
  const c = ind[locale];
  const ar = locale === "ar";
  const base = ar ? "/ar" : "";
  const wrap = "mx-auto w-full max-w-[1240px] px-5 sm:px-6";
  const disp = ar ? "font-display-ar font-bold leading-[1.3]" : "font-extrabold leading-[1.02] tracking-[-0.04em]";
  const h2 = `${disp} text-[clamp(1.9rem,3.2vw,2.5rem)]`;
  const body = ar ? "leading-[1.9]" : "leading-relaxed";
  const limits = [...(EXTRA[ind.slug]?.[locale] ?? []), ...u.limits];
  const others = INDUSTRIES.filter((i) => i.slug !== ind.slug);

  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="bg-[#F4EEE3] text-ink">
      <header className="sticky top-0 z-40 border-b border-[#E0D5C2] bg-[#F4EEE3]/95 backdrop-blur-xl">
        <div className={`${wrap} flex h-[68px] items-center gap-3 sm:gap-6`}>
          <Link href={base || "/"} className={`flex shrink-0 items-center gap-2.5 rounded p-1 ${focus}`} aria-label="HAJIB.AI">
            <Doorway size={24} fill="#007A69" bar="#F4EEE3" />
            <Wordmark className="h-[16px] w-auto text-ink" />
          </Link>
          <span className="hidden text-[15px] text-[#5A5247] md:inline">{u.for} {c.name}</span>
          <div className="flex-1" />
          <Link href={ar ? `/for/${ind.slug}` : `/ar/for/${ind.slug}`} lang={ar ? "en" : "ar"} className={`hidden rounded text-[15px] text-[#2C3A3C] hover:text-ink sm:inline ${focus}`}>{u.other}</Link>
          <Link href="/login" className={`hidden rounded text-[15px] text-[#2C3A3C] hover:text-ink sm:inline ${focus}`}>{u.signIn}</Link>
          <Link href="/signup" className={`inline-flex h-11 items-center whitespace-nowrap rounded-full bg-ink px-5 text-[15px] font-bold text-white hover:bg-ink-2 ${focus}`}>{u.start}</Link>
        </div>
      </header>

      <main>
        <section className={`${wrap} grid items-end gap-10 pb-14 pt-16 lg:grid-cols-[1.1fr_0.9fr]`}>
          <div>
            <span aria-hidden className="inline-flex h-12 w-12 items-center justify-center rounded-[14px] bg-ink text-teal-400">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={ind.icon} /></svg>
            </span>
            <h1 className={`mt-5 ${disp} text-[clamp(2.6rem,6vw,4.75rem)] ${ar ? "" : "leading-[0.98] tracking-[-0.045em]"}`}>{c.title}</h1>
          </div>
          <div>
            <p className={`text-lg text-[#3D4547] sm:text-[19px] ${body}`}>{c.sub}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/signup" className={dark}>{u.cta}</Link>
              <a href="#demo" className={line}>{u.sampleCta}</a>
            </div>
          </div>
        </section>

        <section className={`${wrap} pb-20`}>
          <h2 className={h2}>{u.dayTitle}</h2>
          <p className="mt-2.5 text-base text-[#5A5247]">{u.dayNote}</p>
          <div className="mt-7 grid items-start gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            <ol className="flex flex-col gap-2">
              {c.asks.map((q, i) => (
                <li key={q} className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3.5 rounded-[18px] border border-[#E0D5C2] bg-white px-4 py-4 sm:grid-cols-[88px_minmax(0,1fr)]">
                  <b className="text-[15px] tabular-nums">{TIMES[locale][i] ?? ""}</b>
                  <b dir="auto" className="block text-base">&ldquo;{q}&rdquo;</b>
                </li>
              ))}
              <li className="mt-2 flex items-start gap-2.5 text-[15px] text-[#3D4547]"><svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 flex-none text-teal-700" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4.5 4.5L19 7" /></svg>{u.what}</li>
            </ol>
            <div className="rounded-[26px] bg-ink p-6 text-white">
              <div className="flex justify-between gap-3 text-[13px] text-[#9FB2AF]"><span>{u.sample}</span><span>{u.written}</span></div>
              <div className="mt-3.5 flex flex-col gap-2.5">
                {c.sample.map(([who, text], i) => (
                  <p key={i} className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${who === "caller" ? "self-start bg-white/[0.07]" : "self-end bg-teal-400/[0.14] text-teal-50"}`}>
                    <span className="block text-[11px] font-semibold opacity-75">{who === "caller" ? u.caller : u.hajib}</span><span dir="auto" className="block">{text}</span>
                  </p>
                ))}
              </div>
                          </div>
          </div>
        </section>

        <section className="border-y border-[#E0D5C2] bg-white">
          <div className={`${wrap} py-20`}>
            <h2 className={h2}>{u.handles}</h2>
            <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
              {c.does.map(([a, b], i) => (
                <div key={a} className={`border-t-2 pt-4 ${i === 0 ? "border-teal-700" : "border-ink"}`}>
                  <b className="text-lg">{a}</b>
                  <p className={`mt-2 text-[15px] text-[#3D4547] ${body}`}>{b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className={`${wrap} grid gap-12 py-20 lg:grid-cols-[0.8fr_1.2fr]`}>
          <div>
            <h2 className={h2}>{u.limitsTitle}</h2>
            <p className="mt-3 text-base text-[#5A5247]">{u.limitsSub}</p>
          </div>
          <ul className="flex flex-col">
            {limits.map(([a, b]) => (
              <li key={a} className="border-b border-[#D9CDB8] py-4"><b className="text-[17px]">{a}</b><span className={`mt-1 block text-base text-[#3D4547] ${body}`}>{b}</span></li>
            ))}
          </ul>
        </section>

        <section id="demo" className={`${wrap} scroll-mt-20 pb-20`}>
          <div className="grid items-center gap-8 rounded-[28px] bg-ink p-7 text-white sm:p-10 lg:grid-cols-[auto_1fr]">
            <Doorway size={88} bar="#0A1A1F" />
            <div>
              <h2 className={`${disp} text-[clamp(1.7rem,2.8vw,2.3rem)]`}>{u.demoTitle}</h2>
              <p className={`mt-3 max-w-xl text-[17px] text-[#C9D6D3] ${body}`}>{ind.demo ? u.demoBody : u.demoOther}</p>
              <div className="mt-5"><TestCall tone="dark" locale={locale} demo={ind.demo ? ind.slug : "restaurants"} label={u.demoBtn} /></div>
            </div>
          </div>
        </section>

        <section className="bg-ink text-white">
          <div className={`${wrap} py-20`}>
            <h2 className={h2}>{u.plansTitle}</h2>
            <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {PLANS.map((p) => (
                <Link key={p.key} href={`/signup?plan=${p.key}`} className={`rounded-[20px] p-6 transition-colors ${p.key === "growth" ? "bg-[#F2ECE1] text-ink" : "bg-ink-2 hover:bg-[#173038]"} ${focus}`}>
                  <b className="text-base">{u.planNames[p.key]}</b>
                  <p className="mt-2.5 text-[40px] font-extrabold leading-none tracking-[-0.04em]"><span dir="ltr">{dollars(p.priceCents)}</span><span className="text-base font-medium tracking-normal">{u.mo}</span></p>
                  <p className="mt-2 text-[15px] opacity-80">{u.calls(p.calls)}</p>
                </Link>
              ))}
            </div>
            <p className={`mt-5 text-[15px] text-[#9FB2AF] ${body}`}>{u.plansNote} <Link href={`${base || "/"}#pricing`} className={`rounded text-teal-300 underline underline-offset-4 ${focus}`}>{u.how}</Link></p>
          </div>
        </section>

        <section className={`${wrap} grid gap-12 py-20 lg:grid-cols-[0.8fr_1.2fr]`}>
          <h2 className={h2}>{u.faq}</h2>
          <div>
            {[...c.faq, ...PLAN_FAQ[locale]].map(([q, a]) => (
              <details key={q} className="hj-faq border-b border-[#D9CDB8]">
                <summary className={`flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden ${focus}`}>
                  {q}<span aria-hidden className="hj-plus text-2xl font-light text-teal-700 transition-transform">+</span>
                </summary>
                <p className={`pb-5 text-base text-[#3D4547] ${body}`}>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-teal-400 text-[#04201B]">
          <div className={`${wrap} flex flex-col items-start justify-between gap-6 py-16 sm:flex-row sm:items-center`}>
            <h2 className={`max-w-[680px] ${disp} text-[clamp(1.9rem,3.6vw,2.75rem)]`}>{u.closing}</h2>
            <Link href="/signup" className={dark}>{u.cta}</Link>
          </div>
        </section>

        <section className={`${wrap} py-12`}>
          <p className="text-sm font-semibold text-[#5A5247]">{u.more}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {others.map((o) => <Link key={o.slug} href={`${base}/for/${o.slug}`} className={`inline-flex h-11 items-center rounded-full border border-[#D9CDB8] bg-white/70 px-4 text-[15px] hover:bg-white ${focus}`}>{o[locale].name}</Link>)}
          </div>
        </section>
      </main>

      <footer className={`${wrap} flex flex-wrap items-center justify-between gap-4 pb-12 text-sm text-[#5A5247]`}>
        <span>{u.made}</span>
        <Link href={`${base}/#industries`} className={`inline-flex min-h-11 items-center rounded hover:text-ink ${focus}`}>{u.more}</Link>
      </footer>
    </div>
  );
}
