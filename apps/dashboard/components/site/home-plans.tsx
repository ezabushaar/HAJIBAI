"use client";

// Home v5.1: the "three steps" and pricing sections.
// Steps show a small sample of each screen instead of a lone icon.
// Pricing: a calls-a-day slider picks the plan that fits, and the picked card turns dark.
// Every number here comes from PLANS / CLAIMS or is plain arithmetic on them (price / calls).
import Link from "next/link";
import { useId, useState } from "react";
import { Icon, focus, focusDark, type IconName } from "@/components/site/ui";
import { CLAIMS, planRows } from "@/lib/site/claims";
import type { Locale } from "@/lib/site/nav";

const T = {
  en: {
    stepsT: "Live in three steps.",
    stepsL: "Set it up from your phone or laptop. No hardware, no contract.",
    steps: [
      { t: "Teach it", b: "Add your hours, services and answers, or let it read your website. It only says what you approve." },
      { t: "Test it", b: "Call it from your browser, hear how it answers, and fix anything in a minute." },
      { t: "Forward your line", b: "Forward your calls to your Hajib number. You keep your number and can stop anytime." },
    ],
    sample: "Sample",
    kb: [["Hours", "Mon to Sat, 9 am to 9 pm"], ["Delivery", "Within 5 miles, $4"], ["Parking", "Free lot behind the store"]],
    kbImport: "Import from website",
    caller: "Caller", hajib: "Hajib",
    q: "Are you open on Sunday?", a: "We're closed Sundays. Want me to take a message?",
    tryCall: "Try a live call",
    yourNum: "Your number", hajibNum: "Your Hajib number", fwdOn: "Forwarding on",
    start: "Start free trial",
    priceT: "Simple pricing. Every feature on every plan.",
    priceL: CLAIMS.trial.en,
    sliderQ: "How many calls do you get a day?",
    perDay: (n: number) => (n >= 40 ? "40 or more a day" : `About ${n} a day`),
    monthly: (n: number) => `about ${n} calls a month`,
    fits: "Fits you",
    fit: ["Up to about 1 call a day", "Up to about 5 calls a day", "Up to about 11 calls a day", "Up to about 26 calls a day"],
    mo: "/mo", calls: "calls a month",
    perCall: (c: string) => `${c} a call when you use them all`,
    more: "More than 800 calls a month? Email us and we'll set up a plan.",
    includedT: "Every plan includes",
    included: [["globe", "English and Arabic"], ["mic", "18 voices"], ["transfer", "Warm transfer"], ["cal", "Calendar booking"], ["mail", "Note after every call"], ["alert", "Urgent alerts"], ["book", "Reads your website"], ["plug", "HubSpot, Zapier, Make, MCP"]] as Array<[IconName, string]>,
    countT: "How calls count", countB: CLAIMS.counting.en,
    limitT: "No surprise bill", limitB: CLAIMS.atLimit.en,
    compare: "Compare plans in detail",
  },
  ar: {
    stepsT: "جاهز في ثلاث خطوات.",
    stepsL: "جهّزه من هاتفك أو حاسوبك. بلا أجهزة وبلا عقد.",
    steps: [
      { t: "علّمه", b: "أضف مواعيدك وخدماتك وإجاباتك، أو دعه يقرأ موقعك. لا يقول إلا ما تعتمده." },
      { t: "جرّبه", b: "اتصل به من متصفحك، واسمع كيف يرد، وعدّل أي شيء في دقيقة." },
      { t: "حوّل خطك", b: "حوّل مكالماتك إلى رقم حاجب الخاص بك. رقمك يبقى لك، وتوقف متى شئت." },
    ],
    sample: "مثال",
    kb: [["المواعيد", "من السبت إلى الخميس، ٩ صباحًا إلى ٩ مساءً"], ["التوصيل", "حتى ٥ أميال، ٤ دولارات"], ["المواقف", "موقف مجاني خلف المحل"]],
    kbImport: "استيراد من الموقع",
    caller: "المتصل", hajib: "حاجب",
    q: "هل أنتم مفتوحون يوم الجمعة؟", a: "نفتح بعد صلاة الجمعة. هل أترك لك رسالة؟",
    tryCall: "جرّب مكالمة مباشرة",
    yourNum: "رقمك", hajibNum: "رقم حاجب الخاص بك", fwdOn: "التحويل يعمل",
    start: "ابدأ التجربة المجانية",
    priceT: "أسعار بسيطة. كل الميزات في كل خطة.",
    priceL: CLAIMS.trial.ar,
    sliderQ: "كم مكالمة تصلك في اليوم؟",
    perDay: (n: number) => (n >= 40 ? "40 أو أكثر يوميًا" : `نحو ${n} يوميًا`),
    monthly: (n: number) => `نحو ${n} مكالمة شهريًا`,
    fits: "تناسبك",
    fit: ["حتى مكالمة واحدة يوميًا تقريبًا", "حتى 5 مكالمات يوميًا تقريبًا", "حتى 11 مكالمة يوميًا تقريبًا", "حتى 26 مكالمة يوميًا تقريبًا"],
    mo: "/شهريًا", calls: "مكالمة شهريًا",
    perCall: (c: string) => `${c} للمكالمة عند استخدامها كلها`,
    more: "أكثر من 800 مكالمة شهريًا؟ راسلنا ونجهّز لك خطة.",
    includedT: "كل خطة تشمل",
    included: [["globe", "العربية والإنجليزية"], ["mic", "18 صوتًا"], ["transfer", "تحويل مع شرح"], ["cal", "حجز المواعيد"], ["mail", "ملاحظة بعد كل مكالمة"], ["alert", "تنبيهات عاجلة"], ["book", "يقرأ موقعك"], ["plug", "HubSpot، Zapier، Make، MCP"]] as Array<[IconName, string]>,
    countT: "كيف تُحسب المكالمات", countB: CLAIMS.counting.ar,
    limitT: "بدون فاتورة مفاجئة", limitB: CLAIMS.atLimit.ar,
    compare: "قارن الخطط بالتفصيل",
  },
} as const;

const Sample = ({ label, dark }: { label: string; dark?: boolean }) => (
  <span className={`absolute end-3 top-3 rounded-full px-2 py-0.5 text-[12px] font-medium ${dark ? "bg-white/10 text-[#B9C9C7]" : "bg-canvas text-slate"}`}>{label}</span>
);

export function HomeSteps({ locale, h2, demoHref = "#demo" }: { locale: Locale; h2: string; demoHref?: string }) {
  const t = T[locale];
  const ar = locale === "ar";
  const signup = ar ? "/ar/signup" : "/signup";
  return (
    <section id="how" className="scroll-mt-20 bg-sand py-16 sm:py-24">
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
        <h2 className={`text-center ${h2}`}>{t.stepsT}</h2>
        <p className="mx-auto mt-3 max-w-[52ch] text-center text-[17px] text-slate">{t.stepsL}</p>
        <ol className="relative mt-12 grid gap-5 lg:grid-cols-3">
          {/* connecting line behind the number dots, desktop only */}
          <span aria-hidden className="absolute inset-x-[16%] top-[22px] hidden border-t-2 border-dashed border-sand-ink/25 lg:block" />
          {t.steps.map((s, k) => (
            <li key={s.t} className="relative flex flex-col">
              <span className="relative z-10 mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-ink text-[17px] font-bold text-white tabular-nums ring-8 ring-sand">{k + 1}</span>
              <div className="mt-5 flex flex-1 flex-col overflow-hidden rounded-3xl bg-white shadow-[0_1px_0_rgba(10,26,31,0.06),0_12px_32px_-18px_rgba(10,26,31,0.25)]">
                {/* visual */}
                <div className={`relative min-h-[262px] p-5 pb-6 ${k === 1 ? "bg-ink text-white" : "bg-[#FBF8F1]"}`}>
                  <Sample label={t.sample} dark={k === 1} />
                  {k === 0 && (
                    <div className="mt-7 space-y-2">
                      {t.kb.map(([q, a]) => (
                        <div key={q} className="flex items-center gap-3 rounded-xl border border-line bg-white px-3 py-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-mint text-mint-ink"><Icon name="check" className="h-4 w-4" /></span>
                          <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold">{q}</span><span className="block truncate text-[13px] text-slate">{a}</span></span>
                          <span aria-hidden className="relative h-5 w-9 shrink-0 rounded-full bg-teal-500"><span className="absolute end-0.5 top-0.5 h-4 w-4 rounded-full bg-white" /></span>
                        </div>
                      ))}
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate/40 px-3 py-1 text-[13px] text-slate"><Icon name="globe" className="h-3.5 w-3.5" />{t.kbImport}</span>
                    </div>
                  )}
                  {k === 1 && (
                    <div className="mt-6 space-y-2.5 text-[14px]">
                      <p className="max-w-[85%] rounded-2xl rounded-ss-md bg-white/10 px-3.5 py-2"><span className="block text-[12px] text-[#B9C9C7]">{t.caller}</span>{t.q}</p>
                      <p className="ms-auto max-w-[85%] rounded-2xl rounded-se-md bg-teal-500 px-3.5 py-2 text-ink"><span className="block text-[12px] font-medium opacity-70">{t.hajib}</span>{t.a}</p>
                      <div aria-hidden className="flex h-8 items-center gap-[3px] pt-1" style={{ direction: "ltr" }}>
                        {[6, 14, 22, 12, 28, 18, 9, 24, 16, 30, 12, 20, 8, 26, 14, 10, 22, 6, 18, 12, 24, 9, 16, 6].map((h, i) => <span key={i} className="w-[3px] rounded-full bg-teal-300/80" style={{ height: h }} />)}
                      </div>
                    </div>
                  )}
                  {k === 2 && (
                    <div className="mt-7 space-y-2">
                      <div className="rounded-xl border border-line bg-white px-3.5 py-2.5"><span className="block text-[12px] text-slate">{t.yourNum}</span><bdi dir="ltr" className="text-[17px] font-semibold tabular-nums">(317) 555-0142</bdi></div>
                      <div className="flex justify-center text-teal-600"><Icon name="arrow" className="h-5 w-5 rotate-90" /></div>
                      <div className="flex items-center justify-between rounded-xl bg-mint px-3.5 py-2.5 text-mint-ink">
                        <span><span className="block text-[12px]">{t.hajibNum}</span><bdi dir="ltr" className="text-[17px] font-semibold tabular-nums">(317) 555-0199</bdi></span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[12px] font-semibold"><span className="h-1.5 w-1.5 rounded-full bg-success" />{t.fwdOn}</span>
                      </div>
                    </div>
                  )}
                </div>
                {/* words */}
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-[20px] font-semibold">{s.t}</p>
                  <p className="mt-2 text-[16px] leading-relaxed text-slate">{s.b}</p>
                  {k === 1 && <a href={demoHref} className={`mt-4 inline-flex items-center gap-1.5 self-start rounded-lg text-[15px] font-semibold text-teal-700 hover:underline ${focus}`}><Icon name="play" className="h-4 w-4" />{t.tryCall}</a>}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex justify-center">
          <Link href={signup} className={`inline-flex min-h-[52px] items-center justify-center rounded-xl bg-ink px-6 text-[17px] font-semibold text-white hover:bg-ink-2 ${focus}`}>{t.start}</Link>
        </div>
      </div>
    </section>
  );
}

// Smallest plan whose monthly calls cover the chosen calls a day (x30).
function pickPlan(perDay: number, calls: number[]) {
  const month = perDay * 30;
  const i = calls.findIndex((c) => c >= month);
  return i === -1 ? calls.length - 1 : i;
}

export function HomePricing({ locale, h2, compareHref, asPage, overHref }: { locale: Locale; h2: string; compareHref?: string; asPage?: boolean; overHref?: string }) {
  const H = asPage ? "h1" : "h2";
  const t = T[locale];
  const ar = locale === "ar";
  const plans = planRows(locale);
  const [perDay, setPerDay] = useState(4);
  const pick = pickPlan(perDay, plans.map((p) => p.calls));
  const over = perDay * 30 > plans[plans.length - 1].calls;
  const sid = useId();
  const pct = ((perDay - 1) / 39) * 100;
  return (
    <section id="pricing" className={`scroll-mt-20 ${asPage ? "bg-canvas pt-14 pb-16 sm:pt-20" : "bg-white py-16 sm:py-24"}`}>
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
        <H className={`mx-auto max-w-[22ch] text-center ${h2}`}>{t.priceT}</H>
        <p className="mt-3 text-center text-[16px] text-slate">{t.priceL}</p>

        {/* slider */}
        <div className={`mx-auto mt-10 max-w-[620px] rounded-2xl ${asPage ? "bg-white" : "bg-canvas"} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor={sid} className="text-[16px] font-semibold">{t.sliderQ}</label>
            <span className="text-[15px] text-slate" aria-live="polite"><span className="font-semibold text-ink">{t.perDay(perDay)}</span>{ar ? "، " : ", "}{t.monthly(perDay * 30)}</span>
          </div>
          <input
            id={sid} type="range" min={1} max={40} step={1} value={perDay}
            onChange={(e) => setPerDay(Number(e.target.value))}
            aria-valuetext={`${t.perDay(perDay)}${ar ? "، " : ", "}${t.monthly(perDay * 30)}`}
            className={`hajib-range mt-4 w-full ${focus}`}
            style={{ direction: ar ? "rtl" : "ltr", ["--p" as string]: `${pct}%` }}
          />
        </div>

        {/* plans */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((p, i) => {
            const on = i === pick;
            const per = `$${(Number(p.price.replace(/[^0-9.]/g, "")) / p.calls).toFixed(2)}`;
            return (
              <div key={p.key} className={`relative flex flex-col rounded-3xl p-6 transition-colors duration-200 ${on ? "bg-ink text-white shadow-[0_24px_48px_-24px_rgba(10,26,31,0.6)]" : "border border-line bg-white"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[17px] font-semibold">{p.name}</span>
                  {on && <span className="rounded-full bg-teal-500 px-2.5 py-0.5 text-[12px] font-semibold text-ink">{t.fits}</span>}
                </div>
                <p className={`mt-1 text-[14px] ${on ? "text-[#B9C9C7]" : "text-slate"}`}>{t.fit[i]}</p>
                <p className="mt-5"><bdi dir="ltr" className="text-[46px] font-bold leading-none tracking-[-0.04em] tabular-nums">{p.price}</bdi><span className={`text-[15px] ${on ? "text-[#B9C9C7]" : "text-slate"}`}>{t.mo}</span></p>
                <p className={`mt-3 flex items-center gap-2 text-[15px] ${on ? "text-white" : "text-ink"}`}><Icon name="phone" className={`h-4 w-4 ${on ? "text-teal-300" : "text-teal-600"}`} /><span><bdi dir="ltr" className="font-semibold tabular-nums">{p.calls}</bdi> {t.calls}</span></p>
                <p className={`mt-1 text-[13px] ${on ? "text-[#B9C9C7]" : "text-slate"}`}>{t.perCall(per)}</p>
                <Link
                  href={`${ar ? "/ar" : ""}/signup?plan=${p.key}`}
                  className={`mt-6 inline-flex min-h-11 items-center justify-center rounded-xl text-[15px] font-semibold transition-colors ${on ? `bg-teal-500 text-ink hover:bg-teal-400 ${focusDark}` : `bg-canvas text-ink hover:bg-neutral-100 ${focus}`}`}
                >{t.start}</Link>
              </div>
            );
          })}
        </div>
        {over && <p className="mt-4 text-center text-[15px] text-slate">{overHref ? <a href={overHref} className={`font-semibold text-teal-700 underline underline-offset-4 ${focus}`}>{t.more}</a> : t.more}</p>}

        {/* everything included (the pricing page has its own, longer list) */}
        {!asPage && <div className="mt-10 overflow-hidden rounded-3xl border border-line bg-white">
          <div className="grid lg:grid-cols-[1fr_2fr]">
            <div className="bg-[#FBF8F1] p-6 sm:p-8">
              <p className="text-[22px] font-semibold">{t.includedT}</p>
              <div className="mt-5 space-y-4 text-[15px]">
                <p><span className="flex items-center gap-2 font-semibold"><Icon name="clock" className="h-4 w-4 text-teal-700" />{t.countT}</span><span className="mt-1 block text-slate">{t.countB}</span></p>
                <p><span className="flex items-center gap-2 font-semibold"><Icon name="shield" className="h-4 w-4 text-teal-700" />{t.limitT}</span><span className="mt-1 block text-slate">{t.limitB}</span></p>
              </div>
            </div>
            <ul className="grid grid-cols-2 sm:grid-cols-4">
              {t.included.map(([ic, l]) => (
                <li key={l} className="flex flex-col gap-3 border-line p-5 [&:not(:nth-child(-n+2))]:border-t sm:[&:not(:nth-child(-n+2))]:border-t-0 sm:[&:nth-child(n+5)]:border-t [&:nth-child(odd)]:border-e sm:[&:not(:nth-child(4n))]:border-e">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint text-mint-ink"><Icon name={ic} className="h-[18px] w-[18px]" /></span>
                  <span className="text-[15px] font-medium">{l}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>}
        {compareHref && <div className="mt-6 text-center"><Link href={compareHref} className={`rounded text-[16px] font-semibold underline-offset-4 hover:underline ${focus}`}>{t.compare}</Link></div>}
      </div>
    </section>
  );
}
