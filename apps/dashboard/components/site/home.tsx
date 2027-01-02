import Link from "next/link";
import { DemoTabs, HearButton } from "@/components/site/home-demo";
import { LegacyAnchors } from "@/components/site/legacy-anchors";
import { SiteShell } from "@/components/site/shell";
import { Container, FAQ, Icon, LinkButton, display, focus, type IconName } from "@/components/site/ui";
import { CLAIMS, planRows } from "@/lib/site/claims";
import { INDUSTRY_NAMES, localePath, type Locale } from "@/lib/site/nav";

// Public home, v5 (Jan 2027): sell with things people can see and hear. A real photo-led hero
// with the product on top, a live demo you can talk to, real screenshots of the Hajib dashboard
// (made-up sample data, labelled), a feature grid with icons, industry photos, price, questions.
// Short copy everywhere. Photos are generated illustrations and say so.

type Row = { img: string; icon: IconName; title: string; text: string; points: string[]; href: string; link: string };

const C = {
  en: {
    h1: "The AI receptionist that answers your business phone.",
    lead: "English and Arabic. Answers questions, books appointments, transfers calls, and sends you a note after every call.",
    start: "Start free trial", hear: "Hear Hajib", stopHear: "Playing",
    trial: "14 days or 50 calls, free. No card.",
    illustration: "Illustration",
    liveCall: "Hajib is on the call", liveSub: "Corner Goods, sample",
    noteT: "New message", noteB: "Jen asked for the blue rain jacket in medium. Check stock and call back.",
    works: "Works with",
    proof: [["globe", "English and Arabic"], ["mic", "18 voices"], ["clock", "Answers 24/7 when forwarded"], ["shield", "Says it is an AI"]],
    demoT: "Talk to Hajib right now.", demoL: "Pick a business and call it from your browser. No sign-up.",
    demo: { talk: "Start the live call", tryAsking: "Try asking", note: CLAIMS.demo.en, illustration: "Illustration" },
    demos: [
      { key: "restaurants", icon: "shop", name: "Restaurant", photo: "/home/photo-bakery.webp", biz: "Bayt Grill, a sample restaurant", asks: ["Are you open now?", "Two shawarma plates for pickup.", "Can I speak Arabic?"] },
      { key: "home-services", icon: "home", name: "Plumbing", photo: "/home/photo-plumber.webp", biz: "A sample plumbing and HVAC company", asks: ["My water heater is leaking.", "Do you service my area?", "Can someone come today?"] },
      { key: "salons", icon: "cal", name: "Salon", photo: "/home/photo-salon.webp", biz: "A sample salon", asks: ["Can I book a haircut Saturday?", "How much is a trim?", "Is Sara working tomorrow?"] },
      { key: "masjids", icon: "users", name: "Masjid", photo: "/home/photo-masjid.webp", biz: "A sample masjid and community center", asks: ["When is Jumuah?", "Is there weekend Quran school?", "I'd like to book the hall."] },
    ],
    productT: "Everything lands in one simple dashboard.",
    productL: "Real Hajib screens, shown with made-up sample data.",
    rows: [
      { img: "/home/app-calls.webp", icon: "note", title: "Every call, summed up", text: "Who called, what they needed, and what to do next.", points: ["Short summary of every call", "Callers flagged as new leads or urgent", "Call back in one tap"], href: "/features/messages", link: "Messages and summaries" },
      { img: "/home/app-knowledge.webp", icon: "book", title: "Answers you approve", text: "Hajib only says what you have approved.", points: ["Add answers or import them from your website", "See questions it couldn't answer", "Turn any answer on or off"], href: "/features/knowledge", link: "Approved answers" },
      { img: "/home/app-results.webp", icon: "spark", title: "See what Hajib did", text: "What was handled, transferred or left as a message.", points: ["Results by day, week or month", "Suggestions for what to teach it next", "Works with Claude for questions by chat"], href: "/features", link: "All features" },
    ] as Row[],
    sample: "Sample data",
    gridT: "Built for real front-desk work.",
    grid: [["globe", "English and Arabic", "Switches language mid-call"], ["transfer", "Warm transfer", "Tells your team who and why"], ["cal", "Books appointments", "Google or Outlook calendar"], ["mic", "Listen and take over", "Jump into a live call"], ["mail", "Note after every call", "Plus daily and weekly digests"], ["alert", "Urgent alerts", "Upset or urgent callers go first"], ["book", "Reads your website", "Suggests answers to approve"], ["plug", "Connects to your tools", "HubSpot, Zapier, Make, Claude"]] as Array<[IconName, string, string]>,
    seeAll: "See all features",
    indT: "Made for busy local businesses.",
    ind: [["restaurants", "/home/photo-bakery.webp"], ["home-services", "/home/photo-plumber.webp"], ["salons", "/home/photo-salon.webp"], ["wholesale", "/home/photo-warehouse.webp"], ["masjids", "/home/photo-masjid.webp"], ["retail", "/home/photo-shop.webp"]],
    allInd: "All industries",
    howT: "Live in three steps.",
    how: [["book", "Teach it", "Hours, services and answers. It can read your website."], ["mic", "Test it", "Call it from your browser and adjust."], ["forward", "Forward your line", "Keep your number. Stop anytime."]],
    priceT: "Simple pricing. Every feature on every plan.",
    mo: "/mo", calls: "calls a month", compare: "Compare plans",
    faqT: "Questions",
    faq: [
      ["Do I keep my phone number?", "Yes. You forward your line to a local Hajib number and can stop anytime. Number porting isn't offered."],
      ["Will callers know it's an AI?", "Yes. It tells every caller it is an AI, and answers only from what you approve."],
      ["What if it can't answer?", "It takes a message with the caller's details and saves the question so you can add an answer."],
      ["Can it book appointments?", CLAIMS.calendar.en],
      ["What happens to call data?", "Call audio is not recorded. Transcripts and notes stay in your dashboard. Hajib is not HIPAA compliant."],
    ] as Array<[string, string]>,
    endT: "Let Hajib answer your next call.",
  },
  ar: {
    h1: "موظف الاستقبال الذكي الذي يرد على هاتف عملك.",
    lead: "بالعربية والإنجليزية. يجيب عن الأسئلة، ويحجز المواعيد، ويحوّل المكالمات، ويرسل لك ملاحظة بعد كل مكالمة.",
    start: "ابدأ التجربة المجانية", hear: "اسمع حاجب", stopHear: "يعمل الآن",
    trial: "١٤ يومًا أو ٥٠ مكالمة مجانًا. بدون بطاقة.",
    illustration: "صورة توضيحية",
    liveCall: "حاجب على الخط", liveSub: "كورنر قودز، مثال",
    noteT: "رسالة جديدة", noteB: "جين تسأل عن الجاكيت الأزرق مقاس وسط. تحقق من المخزون واتصل بها.",
    works: "يعمل مع",
    proof: [["globe", "العربية والإنجليزية"], ["mic", "١٨ صوتًا"], ["clock", "يرد على مدار الساعة حين تحوّل خطك"], ["shield", "يقول إنه مساعد ذكي"]],
    demoT: "كلّم حاجب الآن.", demoL: "اختر نشاطًا واتصل به من متصفحك، بدون تسجيل.",
    demo: { talk: "ابدأ المكالمة المباشرة", tryAsking: "جرّب أن تسأل", note: CLAIMS.demo.ar, illustration: "صورة توضيحية" },
    demos: [
      { key: "restaurants", icon: "shop", name: "مطعم", photo: "/home/photo-bakery.webp", biz: "بيت الشواء، مطعم تجريبي", asks: ["هل أنتم مفتوحون الآن؟", "صحنين شاورما استلام.", "ممكن أتكلم إنجليزي؟"] },
      { key: "home-services", icon: "home", name: "سباكة", photo: "/home/photo-plumber.webp", biz: "شركة سباكة وتكييف تجريبية", asks: ["السخان يسرّب ماء.", "هل تخدمون منطقتي؟", "أقدر أحصل فني اليوم؟"] },
      { key: "salons", icon: "cal", name: "صالون", photo: "/home/photo-salon.webp", biz: "صالون تجريبي", asks: ["أبغى أحجز قص شعر السبت.", "كم سعر التهذيب؟", "سارة موجودة بكرة؟"] },
      { key: "masjids", icon: "users", name: "مسجد", photo: "/home/photo-masjid.webp", biz: "مسجد ومركز مجتمعي تجريبي", asks: ["متى صلاة الجمعة؟", "هل توجد مدرسة قرآن نهاية الأسبوع؟", "أبغى أحجز القاعة."] },
    ],
    productT: "كل شيء في لوحة تحكم واحدة بسيطة.",
    productL: "شاشات حاجب الحقيقية، ببيانات تجريبية.",
    rows: [
      { img: "/home/app-messages_ar.webp", icon: "note", title: "كل مكالمة في سطرين", text: "من اتصل، وماذا يحتاج، وما الخطوة التالية.", points: ["ملخص قصير لكل مكالمة", "تمييز العملاء الجدد والعاجلين", "معاودة الاتصال بضغطة"], href: "/features/messages", link: "الرسائل والملخصات" },
      { img: "/home/app-knowledge.webp", icon: "book", title: "إجابات تعتمدها أنت", text: "حاجب لا يقول إلا ما اعتمدته.", points: ["أضف الإجابات أو استوردها من موقعك", "شاهد الأسئلة التي لم يعرفها", "فعّل أي إجابة أو أوقفها"], href: "/features/knowledge", link: "الإجابات المعتمدة" },
      { img: "/home/app-results.webp", icon: "spark", title: "اعرف ماذا فعل حاجب", text: "ما أُجيب، وما حُوّل، وما صار رسالة.", points: ["النتائج باليوم والأسبوع والشهر", "اقتراحات لما تعلّمه بعد ذلك", "يعمل مع Claude للأسئلة بالمحادثة"], href: "/features", link: "كل الميزات" },
    ] as Row[],
    sample: "بيانات تجريبية",
    gridT: "مصمَّم لعمل الاستقبال الحقيقي.",
    grid: [["globe", "العربية والإنجليزية", "يغيّر اللغة أثناء المكالمة"], ["transfer", "تحويل مع تعريف", "يخبر فريقك من ولماذا"], ["cal", "يحجز المواعيد", "تقويم جوجل أو أوتلوك"], ["mic", "استمع واستلم", "ادخل على مكالمة مباشرة"], ["mail", "ملاحظة بعد كل مكالمة", "وملخص يومي وأسبوعي"], ["alert", "تنبيهات عاجلة", "العاجل والمنزعج أولًا"], ["book", "يقرأ موقعك", "ويقترح إجابات لتعتمدها"], ["plug", "يرتبط بأدواتك", "HubSpot وZapier وMake وClaude"]] as Array<[IconName, string, string]>,
    seeAll: "كل الميزات",
    indT: "مصمَّم للأعمال المحلية المشغولة.",
    ind: [["restaurants", "/home/photo-bakery.webp"], ["home-services", "/home/photo-plumber.webp"], ["salons", "/home/photo-salon.webp"], ["wholesale", "/home/photo-warehouse.webp"], ["masjids", "/home/photo-masjid.webp"], ["retail", "/home/photo-shop.webp"]],
    allInd: "كل القطاعات",
    howT: "جاهز في ثلاث خطوات.",
    how: [["book", "علّمه", "المواعيد والخدمات والإجابات، ويمكنه قراءة موقعك."], ["mic", "جرّبه", "اتصل به من متصفحك وعدّل ما تريد."], ["forward", "حوّل خطك", "رقمك يبقى لك، وتوقف متى شئت."]],
    priceT: "أسعار بسيطة. كل الميزات في كل خطة.",
    mo: "/شهريًا", calls: "مكالمة شهريًا", compare: "قارن الخطط",
    faqT: "أسئلة",
    faq: [
      ["هل أحتفظ برقم هاتفي؟", "نعم. تحوّل خطك إلى رقم محلي من حاجب وتوقف متى شئت. نقل الرقم غير متاح."],
      ["هل يعرف المتصل أنه مساعد ذكي؟", "نعم، يقول ذلك لكل متصل، ولا يجيب إلا مما اعتمدته."],
      ["ماذا لو لم يعرف الإجابة؟", "يأخذ رسالة ببيانات المتصل ويحفظ السؤال لتضيف إجابته."],
      ["هل يحجز المواعيد؟", CLAIMS.calendar.ar],
      ["ماذا يحدث لبيانات المكالمات؟", "صوت المكالمة لا يُسجَّل. النصوص والملاحظات في لوحتك. حاجب غير متوافق مع HIPAA."],
    ] as Array<[string, string]>,
    endT: "دع حاجب يرد على مكالمتك التالية.",
  },
} as const;

export function HomePage({ locale }: { locale: Locale }) {
  const c = C[locale];
  const L = (p: string) => localePath(locale, p);
  const ar = locale === "ar";
  const signup = ar ? "/ar/signup" : "/signup";
  const h2 = ar ? "font-display-ar text-[30px] font-bold leading-[1.3] sm:text-[42px]" : "text-[32px] font-bold leading-[1.08] tracking-[-0.04em] sm:text-[46px]";
  return (
    <SiteShell locale={locale} path="/">
      <LegacyAnchors prefix={ar ? "/ar" : ""} />

      {/* Hero */}
      <section className="bg-canvas pb-16 pt-10 sm:pt-14 lg:pb-20">
        <Container className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
          <div>
            <h1 className={`text-balance font-bold ${ar ? "text-[38px] sm:text-[50px] lg:text-[56px]" : "text-[40px] sm:text-[52px] lg:text-[58px]"} ${display(locale)}`}>{c.h1}</h1>
            <p className="mt-5 max-w-[46ch] text-[18px] leading-[1.6] text-slate sm:text-[19px]">{c.lead}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <LinkButton href={signup} variant="ink" size="lg">{c.start}</LinkButton>
              <HearButton src={ar ? "/voices/hamza-ar.mp3" : "/voices/ashley-en.mp3"} label={c.hear} stop={c.stopHear} />
            </div>
            <p className="mt-4 flex items-center gap-2 text-[15px] text-slate"><Icon name="check" className="h-4 w-4 text-teal-700" />{c.trial}</p>
          </div>
          <div className="relative">
            <div className="overflow-hidden rounded-[28px] shadow-[0_24px_60px_rgba(10,26,31,.18)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/home/photo-shop.webp" alt={ar ? "صورة توضيحية: صاحبة متجر تساعد عميلة عند الكاونتر" : "Illustration: a shop owner helps a customer at the counter"} width={1200} height={800} fetchPriority="high" className="aspect-[4/3] w-full object-cover" />
            </div>
            <span className="absolute end-4 top-4 rounded-md bg-black/55 px-2 py-0.5 text-[12px] text-white/90">{c.illustration}</span>
            <div className="absolute -bottom-6 start-4 w-[min(300px,80%)] rounded-2xl bg-ink p-4 text-white shadow-[0_16px_40px_rgba(10,26,31,.35)] sm:-start-8">
              <div className="flex items-center gap-3">
                <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-teal-500 text-ink"><Icon name="phone" className="h-5 w-5" /></span>
                <div className="min-w-0"><p className="text-[15px] font-semibold">{c.liveCall}</p><p className="text-[13px] text-[#B9C9C7]">{c.liveSub}</p></div>
                <span aria-hidden dir="ltr" className="hj-wave ms-auto flex h-6 items-center gap-[3px]">{[8, 14, 10, 18, 12].map((h, i) => <span key={i} className="w-[3px] rounded-full" style={{ height: h }} />)}</span>
              </div>
            </div>
            <div className="absolute -top-5 end-4 hidden w-[260px] rounded-2xl bg-white p-4 shadow-[0_16px_40px_rgba(10,26,31,.18)] sm:block sm:-end-6">
              <p className="flex items-center gap-2 text-[13px] font-semibold text-teal-800"><Icon name="note" className="h-4 w-4" />{c.noteT}</p>
              <p className="mt-1.5 text-[15px] leading-snug">{c.noteB}</p>
            </div>
          </div>
        </Container>
      </section>

      {/* Proof strip */}
      <section className="border-y border-line bg-white py-6">
        <Container className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <ul className="flex flex-wrap gap-x-7 gap-y-3">
            {c.proof.map(([icon, t]) => <li key={t} className="flex items-center gap-2 text-[15px] font-semibold"><span className="text-teal-700"><Icon name={icon} className="h-5 w-5" /></span>{t}</li>)}
          </ul>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="text-[14px] text-slate">{c.works}</span>
            {[["google", "Google Calendar"], ["hubspot", "HubSpot"], ["zapier", "Zapier"], ["make", "Make"]].map(([f, n]) => (
              // eslint-disable-next-line @next/next/no-img-element
              <span key={f} className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink/75"><img src={`/brands/${f}.svg`} alt="" width={18} height={18} className="h-[18px] w-[18px]" />{n}</span>
            ))}
          </div>
        </Container>
      </section>

      {/* Live demo */}
      <section id="demo" className="scroll-mt-20 bg-white py-16 sm:py-24">
        <Container>
          <div className="mb-8 max-w-[640px]">
            <h2 className={h2}>{c.demoT}</h2>
            <p className="mt-3 text-[18px] text-slate">{c.demoL}</p>
          </div>
          <DemoTabs demos={c.demos as never} locale={locale} labels={c.demo} />
        </Container>
      </section>

      {/* Product, real screens */}
      <section id="what" className="scroll-mt-20 bg-canvas py-16 sm:py-24">
        <Container>
          <div className="mx-auto max-w-[720px] text-center">
            <h2 className={h2}>{c.productT}</h2>
            <p className="mt-3 text-[17px] text-slate">{c.productL}</p>
          </div>
          <div className="mt-14 space-y-16 lg:space-y-24">
            {c.rows.map((r, k) => (
              <div key={r.title} className="grid items-center gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
                <div className={k % 2 ? "lg:order-2" : ""}>
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-teal-300"><Icon name={r.icon} className="h-6 w-6" /></span>
                  <h3 className={`mt-5 text-[28px] font-bold leading-[1.15] sm:text-[34px] ${ar ? "font-display-ar" : "tracking-[-0.03em]"}`}>{r.title}</h3>
                  <p className="mt-3 text-[18px] text-slate">{r.text}</p>
                  <ul className="mt-5 space-y-2.5">{r.points.map((p) => <li key={p} className="flex gap-2.5 text-[16px]"><span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-mint text-mint-ink"><Icon name="check" className="h-3 w-3" /></span>{p}</li>)}</ul>
                  <div className="mt-6"><LinkButton href={L(r.href)} variant="quiet">{r.link}</LinkButton></div>
                </div>
                <figure className="relative">
                  <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_20px_50px_rgba(10,26,31,.12)]">
                    <div className="flex h-8 items-center gap-1.5 border-b border-line bg-canvas px-3" aria-hidden><span className="h-2.5 w-2.5 rounded-full bg-[#E4E8E5]" /><span className="h-2.5 w-2.5 rounded-full bg-[#E4E8E5]" /><span className="h-2.5 w-2.5 rounded-full bg-[#E4E8E5]" /></div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.img} alt={`${r.title}: ${c.sample}`} width={1500} height={1000} loading="lazy" decoding="async" className="w-full" />
                  </div>
                  <figcaption className="mt-2 text-[13px] text-slate">{c.sample}</figcaption>
                </figure>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Feature grid */}
      <section className="bg-ink py-16 text-white sm:py-24">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className={h2}>{c.gridT}</h2>
            <Link href={L("/features")} className={`text-[16px] font-semibold text-teal-300 underline underline-offset-4 ${focus}`}>{c.seeAll}</Link>
          </div>
          <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {c.grid.map(([icon, t, b]) => (
              <li key={t}>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.07] text-teal-300"><Icon name={icon} className="h-6 w-6" /></span>
                <p className="mt-4 text-[18px] font-semibold">{t}</p>
                <p className="mt-1 text-[15px] text-[#B9C9C7]">{b}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Industries */}
      <section id="industries" className="scroll-mt-20 bg-white py-16 sm:py-24">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 className={h2}>{c.indT}</h2>
            <Link href={L("/industries")} className={`text-[16px] font-semibold text-teal-800 underline underline-offset-4 ${focus}`}>{c.allInd}</Link>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.ind.map(([slug, img]) => (
              <Link key={slug} href={L(`/for/${slug}`)} className={`group relative block overflow-hidden rounded-[22px] ${focus}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img} alt="" width={1200} height={800} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
                <span className="absolute inset-x-5 bottom-4 flex items-center justify-between text-white">
                  <span className="text-[20px] font-semibold">{INDUSTRY_NAMES[locale][slug]}</span>
                  <Icon name="arrow" className="h-5 w-5 rtl:-scale-x-100" />
                </span>
              </Link>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-slate">{c.illustration}</p>
        </Container>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 bg-sand py-16 sm:py-24">
        <Container>
          <h2 className={`text-center ${h2}`}>{c.howT}</h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {c.how.map(([icon, t, b], k) => (
              <li key={t} className="text-center">
                <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-ink shadow-sm"><Icon name={icon as IconName} className="h-7 w-7" /><span className="absolute -end-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-teal-500 text-[13px] font-bold text-ink">{k + 1}</span></span>
                <p className="mt-5 text-[20px] font-semibold">{t}</p>
                <p className="mx-auto mt-2 max-w-[28ch] text-[16px] text-slate">{b}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Pricing */}
      <section id="pricing" className="scroll-mt-20 bg-white py-16 sm:py-24">
        <Container>
          <h2 className={`mx-auto max-w-[22ch] text-center ${h2}`}>{c.priceT}</h2>
          <p className="mt-3 text-center text-[16px] text-slate">{CLAIMS.trial[locale]}</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {planRows(locale).map((p) => (
              <Link key={p.key} href={`${ar ? "/ar" : ""}/signup?plan=${p.key}`} className={`rounded-2xl border border-line p-6 transition-colors hover:border-ink ${focus}`}>
                <span className="block text-[16px] font-semibold">{p.name}</span>
                <span className="mt-3 block"><bdi dir="ltr" className="text-[44px] font-bold leading-none tracking-[-0.04em] tabular-nums">{p.price}</bdi><span className="text-[15px] text-slate">{c.mo}</span></span>
                <span className="mt-2 block text-[15px] text-slate"><bdi dir="ltr" className="tabular-nums">{p.calls}</bdi> {c.calls}</span>
              </Link>
            ))}
          </div>
          <div className="mt-8 text-center"><LinkButton href={L("/pricing")} variant="quiet">{c.compare}</LinkButton></div>
        </Container>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-canvas py-16 sm:py-24">
        <Container className="max-w-[860px]">
          <h2 className={`text-center ${h2}`}>{c.faqT}</h2>
          <div className="mt-10"><FAQ items={[...c.faq]} locale={locale} /></div>
        </Container>
      </section>

      {/* CTA */}
      <section className="bg-ink py-16 text-white sm:py-20">
        <Container className="text-center">
          <h2 className={`mx-auto max-w-[20ch] ${ar ? "font-display-ar text-[34px] font-bold leading-[1.3] sm:text-[50px]" : "text-[38px] font-bold leading-[1.05] tracking-[-0.045em] sm:text-[56px]"}`}>{c.endT}</h2>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <LinkButton href={signup} size="lg">{c.start}</LinkButton>
            <LinkButton href="#demo" size="lg" variant="outlineDark" icon="play">{ar ? "جرّب مكالمة مباشرة" : "Try a live call"}</LinkButton>
          </div>
          <p className="mt-4 text-[15px] text-[#B9C9C7]">{CLAIMS.trial[locale]}</p>
        </Container>
      </section>
    </SiteShell>
  );
}
