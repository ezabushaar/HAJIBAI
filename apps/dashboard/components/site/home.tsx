import Link from "next/link";
import waves from "@/lib/site/waveforms.json";
import { LegacyAnchors } from "@/components/site/legacy-anchors";
import { SiteShell } from "@/components/site/shell";
import { Container, Icon, LinkButton, display, focus, focusDark, type IconName } from "@/components/site/ui";
import { VoiceHero, type VoiceSample } from "@/components/site/voice-hero";
import { CLAIMS, planRows } from "@/lib/site/claims";
import { localePath, type Locale } from "@/lib/site/nav";

// The public home, landing rethink (Jan 2027), direction "The call, made visible". Six sections:
// 1 what it is, and hear it; 2 what a call turns into; 3 two languages; 4 setup and forwarding;
// 5 price; 6 start. Everything else lives on its own page (features, industries, integrations,
// voices, pricing FAQ). The voice is a real recording; every written call is labelled.

const C = {
  en: {
    h1: "Your phone, answered.",
    lead: "Hajib is an AI receptionist for your business. It answers in English and Arabic, handles the routine, and gives your team a clear next step after every call.",
    start: "Start free trial", live: "Or talk to it live", trial: "14 days or 50 calls. No card.",
    voice: { play: "Play recorded sample", stop: "Stop", choose: "Choose a sample", transcript: "Transcript", recorded: "Recorded sample, real voice", error: "Sample unavailable" },
    callT: "Every call ends with a clear next step.",
    callL: "Hajib answers only from what you approve, and says it is an AI at the start of every call.",
    rows: [
      ["\u201cDo you deliver to Carmel?\u201d", "check", "Answered", "from your approved answers. Anything it doesn't know becomes a message.", "text-success-text"],
      ["\u201cCan I get a haircut Saturday at 11?\u201d", "cal", "Booked", "into your Google or Outlook calendar when it's connected. Without one, it's a request your team confirms.", "text-success-text"],
      ["\u201cMy water heater is leaking.\u201d", "transfer", "Transferred", "to the person on call, with who and why. If no one picks up, you get an urgent message.", "text-info-text"],
    ],
    written: "Written examples",
    allFeatures: "Everything Hajib does",
    hello: ["Hello.", "أهلاً."],
    langL: "Callers can switch between English and Arabic in the middle of a call. Pick from 18 voices, including Gulf, Saudi and Levantine Arabic.",
    voices: "Listen to all 18 voices",
    setT: "Set it up before anyone calls.",
    steps: [["First", "Tell Hajib your hours, services and common questions. It can read your website and suggest answers for you to approve."], ["Then", "Talk to it yourself from your browser. Change anything you don't like."], ["When you're ready", "Forward your business line to your Hajib number. You keep your number, and you can stop forwarding anytime."]],
    setNote: "Number porting isn't offered. Callers only reach Hajib once you turn on forwarding.",
    priceT: "Start free. Then choose your calls.",
    priceL: "Every plan has every feature.", mo: "a month", calls: "calls", compare: "Compare plans and how calls are counted",
    endT: "Let Hajib take the next call.",
    endL: "No card to start. Keep your number. Cancel anytime.",
    help: "Questions?", contact: "Contact us",
  },
  ar: {
    h1: "هاتفك، مُجاب.",
    lead: "حاجب موظف استقبال ذكي لعملك. يرد بالعربية والإنجليزية، ويتولى المعتاد، ويعطي فريقك خطوة واضحة بعد كل مكالمة.",
    start: "ابدأ التجربة المجانية", live: "أو كلّمه مباشرة", trial: "١٤ يومًا أو ٥٠ مكالمة. بدون بطاقة.",
    voice: { play: "شغّل العينة المسجلة", stop: "إيقاف", choose: "اختر عينة", transcript: "النص", recorded: "عينة مسجلة، صوت حقيقي", error: "العينة غير متاحة" },
    callT: "كل مكالمة تنتهي بخطوة واضحة.",
    callL: "يجيب حاجب فقط مما تعتمده، ويقول إنه مساعد ذكي في بداية كل مكالمة.",
    rows: [
      ["«هل توصلون إلى كارمل؟»", "check", "تمت الإجابة", "من إجاباتك المعتمدة. وما لا يعرفه يصبح رسالة.", "text-success-text"],
      ["«أبغى قص شعر السبت الساعة 11.»", "cal", "محجوز", "في تقويم جوجل أو أوتلوك إن كان مربوطًا. وبدونه يصبح طلبًا يؤكده فريقك.", "text-success-text"],
      ["«السخان يسرّب ماء.»", "transfer", "تم التحويل", "إلى المناوب مع من المتصل ولماذا. وإن لم يرد أحد تصلك رسالة عاجلة.", "text-info-text"],
    ],
    written: "أمثلة مكتوبة",
    allFeatures: "كل ما يفعله حاجب",
    hello: ["أهلاً.", "Hello."],
    langL: "يستطيع المتصل أن ينتقل بين العربية والإنجليزية في منتصف المكالمة. اختر من ١٨ صوتًا، بينها لهجات خليجية وسعودية وشامية.",
    voices: "استمع إلى الأصوات الثمانية عشر",
    setT: "جهّزه قبل أن يتصل أحد.",
    steps: [["أولًا", "أخبر حاجب بمواعيدك وخدماتك وأكثر الأسئلة. ويمكنه قراءة موقعك واقتراح إجابات توافق عليها."], ["ثم", "كلّمه بنفسك من متصفحك، وغيّر ما لا يعجبك."], ["حين تكون جاهزًا", "حوّل خط عملك إلى رقم حاجب. يبقى رقمك لك، وتستطيع إيقاف التحويل متى شئت."]],
    setNote: "نقل الرقم غير متاح. ولا يصل المتصلون إلى حاجب إلا بعد أن تفعّل التحويل.",
    priceT: "ابدأ مجانًا، ثم اختر عدد مكالماتك.",
    priceL: "كل خطة فيها كل الميزات.", mo: "شهريًا", calls: "مكالمة", compare: "قارن الخطط واعرف كيف تُحسب المكالمات",
    endT: "دع حاجب يتولى المكالمة التالية.",
    endL: "بدون بطاقة للبدء. يبقى رقمك لك. ألغِ متى شئت.",
    help: "لديك أسئلة؟", contact: "تواصل معنا",
  },
} as const;

function samples(locale: Locale): VoiceSample[] {
  const en: VoiceSample = { key: "ashley-en", lang: "en", tab: "English", voice: "Ashley", src: "/voices/ashley-en.mp3", peaks: waves["ashley-en"].peaks, seconds: waves["ashley-en"].seconds, text: "Thank you for calling. I'm the AI receptionist. How can I help you today?" };
  const ar: VoiceSample = { key: "hamza-ar", lang: "ar", tab: "العربية", voice: locale === "ar" ? "حمزة" : "Hamza", src: "/voices/hamza-ar.mp3", peaks: waves["hamza-ar"].peaks, seconds: waves["hamza-ar"].seconds, text: "شكراً لاتصالك. أنا موظف الاستقبال الآلي. كيف أقدر أساعدك اليوم؟" };
  return locale === "ar" ? [ar, en] : [en, ar];
}

export function HomePage({ locale }: { locale: Locale }) {
  const c = C[locale];
  const L = (p: string) => localePath(locale, p);
  const signup = locale === "ar" ? "/ar/signup" : "/signup";
  const ar = locale === "ar";
  const h2 = ar ? "font-display-ar text-[32px] font-bold leading-[1.3] sm:text-[44px]" : "text-[34px] font-semibold leading-[1.08] tracking-[-0.04em] sm:text-[48px]";
  return (
    <SiteShell locale={locale} path="/" dark>
      <LegacyAnchors prefix={ar ? "/ar" : ""} />

      {/* 1. What it is, and hear it */}
      <section className="bg-ink pb-20 pt-28 text-white sm:pb-24 lg:pt-36">
        <Container className="grid gap-14 lg:grid-cols-[1fr_1.05fr] lg:items-end lg:gap-20">
          <div>
            <h1 className={`font-bold ${ar ? "text-[52px] sm:text-[72px] lg:text-[66px] xl:text-[84px]" : "text-[56px] sm:text-[80px] lg:text-[76px] xl:text-[96px]"} ${display(locale)}`}>{c.h1}</h1>
            <p className="mt-6 max-w-[44ch] text-[18px] leading-[1.6] text-[#B9C9C7] sm:text-[20px]">{c.lead}</p>
            <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <LinkButton href={signup} size="lg">{c.start}</LinkButton>
              <Link href={L("/demo")} className={`inline-flex min-h-11 items-center gap-1.5 text-[17px] font-semibold text-white underline decoration-white/40 underline-offset-[6px] hover:decoration-white ${focusDark}`}>
                {c.live}<Icon name="arrow" className="h-4 w-4 rtl:-scale-x-100" />
              </Link>
            </div>
            <p className="mt-4 text-[15px] text-[#B9C9C7]">{c.trial}</p>
          </div>
          <div className="lg:pb-2">
            <VoiceHero samples={samples(locale)} labels={c.voice} />
          </div>
        </Container>
      </section>

      {/* 2. What a call turns into */}
      <section id="what" className="scroll-mt-20 bg-sand py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <h2 className={h2}>{c.callT}</h2>
            <p className="mt-5 max-w-[40ch] text-[18px] leading-[1.6] text-slate">{c.callL}</p>
            <div className="mt-7"><LinkButton href={L("/features")} variant="quiet">{c.allFeatures}</LinkButton></div>
          </div>
          <div>
            <ol className="divide-y divide-sand-2 border-y border-sand-2">
              {c.rows.map(([ask, icon, state, rest, tone]) => (
                <li key={ask} className="py-8 sm:py-10">
                  <p className={`text-[24px] font-semibold leading-[1.3] sm:text-[30px] ${ar ? "font-display-ar" : "tracking-[-0.02em]"}`}>{ask}</p>
                  <p className="mt-3 flex gap-2.5 text-[17px] leading-[1.55] text-slate">
                    <span className={`mt-0.5 ${tone}`}><Icon name={icon as IconName} className="h-5 w-5" /></span>
                    <span><span className={`font-semibold ${tone}`}>{state}</span> {rest}</span>
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[13px] text-slate">{c.written}</p>
          </div>
        </Container>
      </section>

      {/* 3. Two languages */}
      <section className="overflow-hidden bg-white py-20 sm:py-28">
        <Container>
          <p aria-hidden className="flex flex-wrap items-baseline gap-x-10 gap-y-2 text-[72px] font-bold leading-none sm:text-[120px] lg:text-[160px]">
            <span lang={ar ? "ar" : "en"} dir={ar ? "rtl" : "ltr"} className={ar ? "font-display-ar" : "tracking-[-0.06em]"}>{c.hello[0]}</span>
            <span lang={ar ? "en" : "ar"} dir={ar ? "ltr" : "rtl"} className={`text-teal-600 ${ar ? "tracking-[-0.06em]" : "font-display-ar"}`}>{c.hello[1]}</span>
          </p>
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr] lg:items-end">
            <h2 className="max-w-[34ch] text-[21px] leading-[1.55] text-ink sm:text-[24px]">{c.langL}</h2>
            <div className="lg:text-end"><LinkButton href={L("/voices")} variant="quiet">{c.voices}</LinkButton></div>
          </div>
        </Container>
      </section>

      {/* 4. Setup and forwarding */}
      <section id="how" className="scroll-mt-20 bg-canvas py-20 sm:py-28">
        <Container>
          <h2 className={`max-w-[20ch] ${h2}`}>{c.setT}</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
            {c.steps.map(([when, what]) => (
              <li key={when} className="border-t-2 border-ink pt-5">
                <p className="text-[19px] font-semibold">{when}</p>
                <p className="mt-2 text-[17px] leading-[1.6] text-slate">{what}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 text-[15px] text-slate">{c.setNote}</p>
        </Container>
      </section>

      {/* 5. Price */}
      <section id="pricing" className="scroll-mt-20 bg-white py-20 sm:py-28">
        <Container>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <h2 className={`max-w-[18ch] ${h2}`}>{c.priceT}</h2>
            <p className="text-[17px] text-slate">{c.priceL} {CLAIMS.trial[locale]}</p>
          </div>
          <ul className="mt-12 grid grid-cols-2 border-t border-line lg:grid-cols-4">
            {planRows(locale).map((p, k) => (
              <li key={p.key} className={`border-b border-line py-7 lg:border-b-0 ${k % 2 ? "ps-6" : "pe-6"} lg:px-0 ${k > 0 ? "lg:border-s lg:ps-8" : ""}`}>
                <Link href={`${ar ? "/ar" : ""}/signup?plan=${p.key}`} className={`block rounded-lg ${focus}`}>
                  <span className="block text-[16px] font-semibold text-slate">{p.name}</span>
                  <span className="mt-3 block"><bdi dir="ltr" className="text-[44px] font-bold leading-none tracking-[-0.04em] tabular-nums sm:text-[56px]">{p.price}</bdi></span>
                  <span className="mt-2 block text-[16px] text-slate">{c.mo}, <bdi dir="ltr" className="tabular-nums">{p.calls}</bdi> {c.calls}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8"><LinkButton href={L("/pricing")} variant="quiet">{c.compare}</LinkButton></div>
        </Container>
      </section>

      {/* 6. Start */}
      <section className="bg-ink py-20 text-white sm:py-28">
        <Container className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className={`max-w-[16ch] ${ar ? "font-display-ar text-[40px] font-bold leading-[1.25] sm:text-[60px]" : "text-[44px] font-bold leading-[1.02] tracking-[-0.05em] sm:text-[68px]"}`}>{c.endT}</h2>
            <p className="mt-5 text-[18px] text-[#B9C9C7]">{c.endL}</p>
          </div>
          <div className="flex flex-col items-start gap-4">
            <LinkButton href={signup} size="lg">{c.start}</LinkButton>
            <p className="text-[15px] text-[#B9C9C7]">{c.help} <Link href={L("/contact")} className={`font-semibold text-white underline underline-offset-4 ${focusDark}`}>{c.contact}</Link></p>
          </div>
        </Container>
      </section>
    </SiteShell>
  );
}
