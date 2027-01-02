import Link from "next/link";
import { Doorway } from "@/components/doorway";
import { TestCall } from "@/components/test-call";
import { HeroPlay, HeroStage, OutcomeStage } from "@/components/site/home-stage";
import { SamplePlayer } from "@/components/site/interactive";
import { LegacyAnchors } from "@/components/site/legacy-anchors";
import { CalendarSample, KnowledgeSample, RouteDiagram } from "@/components/site/product";
import { SiteShell } from "@/components/site/shell";
import { Container, FAQ, Icon, LinkButton, OutcomeBadge, Section, SectionIntro, display, focus, h2Class, type IconName, type Outcome } from "@/components/site/ui";
import { CLAIMS, COMPANY, SUPPORT_EMAIL, planRows } from "@/lib/site/claims";
import { INDUSTRY_NAMES, localePath, type Locale } from "@/lib/site/nav";

// The public home, release 2 (live post-launch audit, Jan 2027). Nine sections, each answering a
// new buyer question: what it is and how it sounds, the sound and the note you get, what it does
// during a call, who it is for, setup and tools, trust, price, questions, start. The voice and the
// call result are the centre. Facts come from lib/site/claims.ts; written calls are labelled.

const C = {
  en: {
    eyebrow: "AI receptionist for your business",
    h1: "Keep your business moving. Let Hajib answer the phone.",
    lead: "Answer calls in English and Arabic, capture requests, book appointments with a connected calendar, and get clear next steps for your team.",
    start: "Start free trial", play: "Listen to a 5-second example", playing: "Playing, press to stop", live: "Try a live demo",
    micro: "14 days or 50 calls. No card. Keep your number with forwarding.",
    stageLabels: { incoming: "Incoming call", sample: "Written example", replay: "Replay", result: "What your team gets", pick: "Choose an example", hajib: "Hajib", caller: "Caller" },
    scenes: [
      { key: "order", tab: "Order", biz: "Northside Bakery", lines: [["hajib", "Thanks for calling Northside Bakery. I'm the AI assistant."], ["caller", "Can I order a birthday cake for Saturday?"], ["hajib", "Of course. I'll take the details for the team to confirm."]], result: { title: "Cake order request", rows: [["Caller", "Dana W."], ["Pickup", "Saturday"]], outcome: "requested", label: "Request captured", next: "Call Dana to confirm price and flavor" } },
      { key: "book", tab: "Appointment", biz: "Studio Noor", lines: [["caller", "Can I get a haircut Saturday morning?"], ["hajib", "Saturday at 11:00 is open. Shall I book it?"], ["caller", "Yes, please."]], result: { title: "Haircut booked", rows: [["Time", "Sat 11:00 AM"], ["Calendar", "Connected"]], outcome: "confirmed", label: "Booked", next: "Nothing to do. It's in your calendar" } },
      { key: "transfer", tab: "Transfer", biz: "Reed Plumbing", lines: [["caller", "My water heater is leaking."], ["hajib", "I'm sorry. Let me connect you to our on-call tech."], ["hajib", "They didn't pick up, so I've sent them an urgent message."]], result: { title: "Urgent message", rows: [["Caller", "Sam R."], ["Need", "Leak, today"]], outcome: "attention", label: "Transfer not answered", next: "Alert sent to the on-call tech" } },
    ],
    hearT: "Hear the difference.", hearL: "These are real recorded samples of two of the 18 voices. Every voice speaks English and Arabic, and callers can switch in the same call.",
    samples: [["/voices/ashley-en.mp3", "Ashley, English", "en", "Thank you for calling. I'm the AI receptionist. How can I help you today?"], ["/voices/hamza-ar.mp3", "Hamza, Arabic", "ar", "شكراً لاتصالك. أنا موظف الاستقبال الآلي. كيف أقدر أساعدك اليوم؟"]],
    recorded: "Recorded sample", said: "What it says",
    liveT: "Or talk to it yourself", liveB: "A live call with a sample restaurant, in your browser. No sign-up.", liveBtn: "Talk to Hajib now",
    moreVoices: "All 18 voices", moreDemos: "Other sample businesses",
    switchT: "A caller switches language", switchSample: "Written example",
    switchLines: [["hajib", "en", "Thanks for calling. How can I help?"], ["caller", "ar", "ممكن أتكلم عربي؟"], ["hajib", "ar", "أكيد، تفضل. كيف أقدر أساعدك؟"]],
    switchNote: { title: "Note in your inbox, in English", rows: [["Caller language", "Arabic"], ["Asked", "Catering for Friday"]], label: "Message for you" },
    stageT: "From a ringing phone to a clear next step.",
    tabs: [
      { key: "answer", label: "Answer questions", title: "Answers from what you approved", body: "Hours, services, prices you choose to share. A question it cannot answer becomes a message, and it is saved so you can add an answer.", need: "", href: "/features/knowledge", link: "How approved answers work" },
      { key: "book", label: "Book appointments", title: "Booked, or a request for your team", body: "With Google Calendar or Outlook connected, Hajib books open times during the call. Without one, it takes the request and your team confirms.", need: "Needs a connected calendar to book.", href: "/features/appointments", link: "How booking works" },
      { key: "team", label: "Connect your team", title: "Warm transfer, with a fallback", body: "Hajib tells your team who is calling and why, then connects them. If nobody picks up, it takes a message and alerts you.", need: "", href: "/features/call-routing", link: "How transfers work" },
    ],
    know: [{ q: "Do you deliver?", a: "Yes, within five miles of the shop.", state: "approved", label: "Approved" }, { q: "Are you open on Eid?", a: "No approved answer yet. Saved for you to answer.", state: "review", label: "Needs review" }],
    cal: { day: "Thursday", booked: ["Booked", "Priya S., consultation, 9:30 AM"], request: ["Request", "No calendar connected: your team confirms"] },
    route: { steps: [{ icon: "phone", title: "A caller asks for a person", note: "Hajib finds out who and why" }, { icon: "transfer", title: "Transfers with a short intro", note: "\"Sam, water heater leak, urgent\"" }], fallback: { title: "No one picks up", note: "Hajib takes a message and sends an alert" } },
    sample: "Sample",
    bizT: "When you're busy with a customer, Hajib can handle the next call.",
    big: [["restaurants", "Two chicken shawarma plates for pickup.", "requested", "Order request, read back"], ["home-services", "My AC stopped working. Can someone come today?", "attention", "Urgent, transferred"], ["wholesale", "Ten cases of rose water for Corner Market.", "requested", "Reorder for your team to enter"]],
    small: ["salons", "masjids", "retail"], allInd: "All industries",
    setupT: "Your number stays yours.",
    steps: [["Teach Hajib", "Greeting, hours and answers. Approve the suggestions it reads from your website."], ["Test it yourself", "Try voices and talk to it in your browser before anyone calls."], ["Forward calls when ready", "Get a local number and forward your line. Stop anytime. Numbers are not ported."]],
    toolsT: "Works with", tools: [["google", "Google Calendar, Outlook", "Books appointments"], ["hubspot", "HubSpot, GoHighLevel", "Saves callers and notes"], ["zapier", "Zapier, Make", "Sends each finished call"], ["", "Claude (MCP)", "Ask about calls, update answers"]], seeInt: "See integrations",
    trustT: "Built for your business. Under your control.",
    trust: [["book", "Only what you approve", "Anything else becomes a message for your team."], ["mic", "Honest with callers", "Every call starts with Hajib saying it is an AI."], ["lock", "Clear about data", "Call audio is not recorded. Written transcripts are kept in your dashboard."], ["users", "Made in Indianapolis", "By Hajib LLC. Questions go to a person at support@hajib.ai."]],
    privacy: "Privacy notice", priceT: "Every feature. Choose your call allowance.", from: "From", mo: "/mo", calls: "calls", compare: "Compare plans",
    countNote: "A month counts calls answered, or minutes divided by 3, whichever is higher.",
    faqT: "Questions owners ask first",
    faq: [
      ["Do I keep my current number?", "Yes. You forward your line to a local Hajib number, all calls or only missed ones, and stop anytime. Number porting is not offered."],
      ["Does it answer every call, or only missed ones?", "Only the calls your phone forwards to it. Many owners forward when they can't pick up, or after hours."],
      ["What if Hajib doesn't know the answer?", "It takes the caller's details and question for your team, and saves the question so you can add an answer."],
      ["Can it book appointments?", CLAIMS.calendar.en],
      ["How do the trial and calls work?", `${CLAIMS.trial.en} ${CLAIMS.atLimit.en}`],
      ["What happens to call data?", "Call audio is not recorded. Transcripts and notes are stored in your dashboard and visible only to your team. Hajib is not HIPAA compliant."],
    ] as Array<[string, string]>,
    endT: "Your team can focus. Your callers can be heard.",
  },
  ar: {
    eyebrow: "موظف استقبال ذكي لعملك",
    h1: "واصل عملك، ودع حاجب يرد على الهاتف.",
    lead: "يرد على المكالمات بالعربية والإنجليزية، ويأخذ الطلبات، ويحجز المواعيد مع تقويم مربوط، ويرسل لفريقك خطوات واضحة.",
    start: "ابدأ التجربة المجانية", play: "اسمع مثالًا من ٥ ثوانٍ", playing: "يعمل الآن، اضغط للإيقاف", live: "جرّب مكالمة مباشرة",
    micro: "١٤ يومًا أو ٥٠ مكالمة. بدون بطاقة. احتفظ برقمك عبر التحويل.",
    stageLabels: { incoming: "مكالمة واردة", sample: "مثال مكتوب", replay: "أعد العرض", result: "ما يصل فريقك", pick: "اختر مثالًا", hajib: "حاجب", caller: "المتصل" },
    scenes: [
      { key: "order", tab: "طلب", biz: "مخبز نورث سايد", lines: [["hajib", "شكرًا لاتصالك بمخبز نورث سايد. أنا المساعد الذكي."], ["caller", "أبغى أطلب كيكة عيد ميلاد ليوم السبت."], ["hajib", "أكيد. سآخذ التفاصيل ليؤكدها الفريق."]], result: { title: "طلب كيكة", rows: [["المتصلة", "سارة ح."], ["الاستلام", "السبت"]], outcome: "requested", label: "تم أخذ الطلب", next: "اتصل بسارة لتأكيد السعر والنكهة" } },
      { key: "book", tab: "موعد", biz: "ستوديو نور", lines: [["caller", "أبغى قص شعر صباح السبت."], ["hajib", "السبت الساعة ١١ متاح. أحجزه لك؟"], ["caller", "نعم، لو سمحت."]], result: { title: "قص شعر محجوز", rows: [["الوقت", "السبت ١١ ص"], ["التقويم", "مربوط"]], outcome: "confirmed", label: "محجوز", next: "لا شيء عليك، الموعد في تقويمك" } },
      { key: "transfer", tab: "تحويل", biz: "ريد للسباكة", lines: [["caller", "السخان يسرّب ماء."], ["hajib", "آسف لذلك. سأوصلك بالفني المناوب."], ["hajib", "لم يرد، فأرسلت له رسالة عاجلة."]], result: { title: "رسالة عاجلة", rows: [["المتصل", "سام ر."], ["الحاجة", "تسرّب، اليوم"]], outcome: "attention", label: "لم يُرد على التحويل", next: "أُرسل تنبيه للفني المناوب" } },
    ],
    hearT: "اسمع الفرق.", hearL: "هذه عينات مسجلة حقيقية لصوتين من ١٨ صوتًا. كل صوت يتحدث العربية والإنجليزية، ويستطيع المتصل تغيير اللغة في المكالمة نفسها.",
    samples: [["/voices/hamza-ar.mp3", "حمزة، بالعربية", "ar", "شكراً لاتصالك. أنا موظف الاستقبال الآلي. كيف أقدر أساعدك اليوم؟"], ["/voices/ashley-en.mp3", "Ashley، بالإنجليزية", "en", "Thank you for calling. I'm the AI receptionist. How can I help you today?"]],
    recorded: "عينة مسجلة", said: "ما تقوله العينة",
    liveT: "أو كلّمه بنفسك", liveB: "مكالمة مباشرة مع مطعم تجريبي من متصفحك، بدون تسجيل.", liveBtn: "كلّم حاجب الآن",
    moreVoices: "كل الأصوات الثمانية عشر", moreDemos: "أنشطة تجريبية أخرى",
    switchT: "متصل يغيّر اللغة", switchSample: "مثال مكتوب",
    switchLines: [["hajib", "en", "Thanks for calling. How can I help?"], ["caller", "ar", "ممكن أتكلم عربي؟"], ["hajib", "ar", "أكيد، تفضل. كيف أقدر أساعدك؟"]],
    switchNote: { title: "ملاحظة في بريدك بالعربية", rows: [["لغة المتصل", "العربية"], ["الطلب", "ضيافة يوم الجمعة"]], label: "رسالة لك" },
    stageT: "من هاتف يرن إلى خطوة تالية واضحة.",
    tabs: [
      { key: "answer", label: "يجيب عن الأسئلة", title: "إجابات مما اعتمدته", body: "المواعيد والخدمات والأسعار التي تختار مشاركتها. والسؤال الذي لا يعرفه يصبح رسالة، ويُحفظ لتضيف إجابته.", need: "", href: "/features/knowledge", link: "كيف تعمل الإجابات المعتمدة" },
      { key: "book", label: "يحجز المواعيد", title: "محجوز، أو طلب لفريقك", body: "مع تقويم جوجل أو أوتلوك مربوطًا، يحجز حاجب الأوقات المتاحة أثناء المكالمة. وبدونه يأخذ الطلب ويؤكده فريقك.", need: "يحتاج تقويمًا مربوطًا ليحجز.", href: "/features/appointments", link: "كيف يعمل الحجز" },
      { key: "team", label: "يوصل فريقك", title: "تحويل مع تعريف، وبديل جاهز", body: "يخبر حاجب فريقك من المتصل ولماذا ثم يوصله. وإن لم يرد أحد يأخذ رسالة وينبهك.", need: "", href: "/features/call-routing", link: "كيف يعمل التحويل" },
    ],
    know: [{ q: "هل عندكم توصيل؟", a: "نعم، ضمن ثمانية كيلومترات من المحل.", state: "approved", label: "معتمدة" }, { q: "هل تفتحون يوم العيد؟", a: "لا توجد إجابة معتمدة بعد. حُفظ السؤال لتجيب عنه.", state: "review", label: "تحتاج مراجعة" }],
    cal: { day: "الخميس", booked: ["محجوز", "بريا س.، استشارة، ٩:٣٠ ص"], request: ["طلب", "بدون تقويم مربوط: يؤكده فريقك"] },
    route: { steps: [{ icon: "phone", title: "متصل يطلب شخصًا", note: "يعرف حاجب من ولماذا" }, { icon: "transfer", title: "يحوّل مع تعريف قصير", note: "«سام، تسرّب سخان، عاجل»" }], fallback: { title: "لم يرد أحد", note: "يأخذ حاجب رسالة ويرسل تنبيهًا" } },
    sample: "مثال",
    bizT: "وأنت مشغول مع عميل، يتولى حاجب المكالمة التالية.",
    big: [["restaurants", "صحنين شاورما دجاج استلام.", "requested", "طلب مقروء على المتصل"], ["home-services", "المكيف خربان، أقدر أحصل فني اليوم؟", "attention", "عاجل، تم التحويل"], ["wholesale", "عشر كراتين ماء ورد لكورنر ماركت.", "requested", "طلب يُدخله فريقك"]],
    small: ["salons", "masjids", "retail"], allInd: "كل القطاعات",
    setupT: "رقمك يبقى لك.",
    steps: [["عرّف حاجب بعملك", "الترحيب والمواعيد والإجابات، ووافق على ما يقترحه من موقعك."], ["جرّبه بنفسك", "جرّب الأصوات وكلّمه من متصفحك قبل أن يتصل أحد."], ["حوّل المكالمات حين تكون جاهزًا", "خذ رقمًا محليًا وحوّل خطك، وأوقف متى شئت. لا يُنقل رقمك."]],
    toolsT: "يعمل مع", tools: [["google", "تقويم جوجل، أوتلوك", "يحجز المواعيد"], ["hubspot", "HubSpot، GoHighLevel", "يحفظ المتصلين والملاحظات"], ["zapier", "Zapier، Make", "يرسل كل مكالمة منتهية"], ["", "Claude (MCP)", "اسأل عن المكالمات وعدّل الإجابات"]], seeInt: "اطّلع على الربط",
    trustT: "مصمَّم لعملك، وتحت سيطرتك.",
    trust: [["book", "ما تعتمده فقط", "وأي شيء آخر يصبح رسالة لفريقك."], ["mic", "صادق مع المتصلين", "تبدأ كل مكالمة بأن يقول حاجب إنه مساعد ذكي."], ["lock", "واضح في البيانات", "صوت المكالمة لا يُسجَّل، والنصوص المكتوبة تُحفظ في لوحتك."], ["users", "صُنع في إنديانابوليس", "من Hajib LLC، ويرد على أسئلتك شخص عبر support@hajib.ai."]],
    privacy: "سياسة الخصوصية", priceT: "كل الميزات. اختر عدد مكالماتك.", from: "من", mo: "/شهريًا", calls: "مكالمة", compare: "قارن الخطط",
    countNote: "يُحسب الشهر بعدد المكالمات أو الدقائق مقسومة على ٣، أيهما أكبر.",
    faqT: "أول ما يسأله أصحاب الأعمال",
    faq: [
      ["هل أحتفظ برقمي الحالي؟", "نعم. تحوّل خطك إلى رقم محلي من حاجب، كل المكالمات أو الفائتة فقط، وتوقف متى شئت. نقل الرقم غير متاح."],
      ["هل يرد على كل المكالمات أم الفائتة فقط؟", "على المكالمات التي يحوّلها هاتفك إليه فقط. كثيرون يحوّلون حين لا يستطيعون الرد أو بعد الدوام."],
      ["ماذا لو لم يعرف حاجب الإجابة؟", "يأخذ بيانات المتصل وسؤاله لفريقك، ويحفظ السؤال لتضيف إجابته."],
      ["هل يحجز المواعيد؟", CLAIMS.calendar.ar],
      ["كيف تعمل التجربة والمكالمات؟", `${CLAIMS.trial.ar} ${CLAIMS.atLimit.ar}`],
      ["ماذا يحدث لبيانات المكالمات؟", "صوت المكالمة لا يُسجَّل. النصوص والملاحظات محفوظة في لوحتك ولا يراها إلا فريقك. حاجب غير متوافق مع HIPAA."],
    ] as Array<[string, string]>,
    endT: "فريقك يركّز، ومتصلوك يُسمَعون.",
  },
} as const;

export function HomePage({ locale }: { locale: Locale }) {
  const c = C[locale];
  const L = (p: string) => localePath(locale, p);
  const signup = locale === "ar" ? "/ar/signup" : "/signup";
  const plans = planRows(locale);
  return (
    <SiteShell locale={locale} path="/" dark>
      <LegacyAnchors prefix={locale === "ar" ? "/ar" : ""} />

      {/* 1. Hero: what it is, hear it, start */}
      <section className="relative overflow-hidden bg-ink pb-14 pt-28 text-white lg:pb-16 lg:pt-32">
        <div aria-hidden className="pointer-events-none absolute end-[-10%] top-[10%] h-[560px] w-[640px] rounded-full bg-[radial-gradient(closest-side,rgba(0,184,156,.12),transparent)]" />
        <Container className="relative grid items-center gap-10 lg:grid-cols-[1.08fr_1fr] lg:gap-14">
          <div>
            <p className="text-[15px] font-semibold text-teal-300">{c.eyebrow}</p>
            <h1 className={`mt-4 text-balance font-bold ${locale === "ar" ? "text-[36px] sm:text-[46px] lg:text-[54px]" : "text-[40px] sm:text-[52px] lg:text-[clamp(46px,4.3vw,64px)]"} ${display(locale)}`}>{c.h1}</h1>
            <p className="mt-5 max-w-[52ch] text-[18px] leading-[1.6] text-[#B9C9C7]">{c.lead}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <LinkButton href={signup} size="lg">{c.start}</LinkButton>
              <HeroPlay src={locale === "ar" ? "/voices/hamza-ar.mp3" : "/voices/ashley-en.mp3"} label={c.play} playingLabel={c.playing} note="" />
            </div>
            <p className="mt-4"><Link href="#hear" className="inline-flex min-h-11 items-center gap-1.5 text-[16px] font-semibold text-teal-300 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-teal-300">{c.live} <Icon name="arrow" className="h-4 w-4 rtl:-scale-x-100" /></Link></p>
            <p className="mt-2 text-[15px] text-[#B9C9C7]">{c.micro}</p>
          </div>
          <HeroStage scenes={c.scenes as never} labels={c.stageLabels} />
        </Container>
      </section>

      {/* 2. Hear it, try it, see the note */}
      <Section id="hear" tone="sand">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
          <div>
            <SectionIntro locale={locale} title={c.hearT} lead={c.hearL} />
            <div className="mt-6 space-y-3">
              {c.samples.map(([src, label, lang, text]) => (
                <div key={src}>
                  <SamplePlayer src={src} label={label} note={c.recorded} lang={lang} />
                  <p className="mt-1.5 ps-3 text-[14px] text-slate"><span className="font-semibold">{c.said}:</span> <span lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="block">{text}</span></p>
                </div>
              ))}
            </div>
            <p className="mt-3"><LinkButton href={L("/voices")} variant="quiet">{c.moreVoices}</LinkButton></p>
          </div>
          <div className="space-y-4">
            <div className="rounded-[22px] bg-ink p-5 text-white sm:p-6">
              <div className="flex items-center justify-between text-[13px] text-[#B9C9C7]"><span className="font-semibold text-white">{c.switchT}</span><span>{c.switchSample}</span></div>
              <ol className="mt-4 space-y-2.5">
                {c.switchLines.map(([who, lang, text], k) => (
                  <li key={k} className={`flex ${who === "hajib" ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 ${who === "hajib" ? "bg-[#183239]" : "bg-white text-ink"}`}>
                      <p className={`text-[12px] font-semibold ${who === "hajib" ? "text-teal-300" : "text-slate"}`}>{who === "hajib" ? c.stageLabels.hajib : c.stageLabels.caller}, <span lang={lang}>{lang === "en" ? "English" : "العربية"}</span></p>
                      <p lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="mt-0.5 text-[16px]">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-4 rounded-2xl bg-white p-4 text-ink">
                <div className="flex items-center justify-between gap-2"><p className="text-[16px] font-semibold">{c.switchNote.title}</p><OutcomeBadge kind="message">{c.switchNote.label}</OutcomeBadge></div>
                <dl className="mt-2 space-y-1 text-[14px]">{c.switchNote.rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line pb-1"><dt className="text-slate">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
              </div>
            </div>
            <div className="rounded-2xl border border-sand-2 bg-white p-5">
              <p className="text-[18px] font-semibold">{c.liveT}</p>
              <p className="mt-1 text-[15px] text-slate">{c.liveB}</p>
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <TestCall demo="restaurants" locale={locale} label={c.liveBtn} />
                <Link href={L("/demo")} className={`text-[15px] font-semibold text-teal-800 underline underline-offset-4 ${focus}`}>{c.moreDemos}</Link>
              </div>
              <p className="mt-3 text-[14px] leading-relaxed text-slate">{CLAIMS.demo[locale]}</p>
            </div>
          </div>
        </div>
      </Section>

      {/* 3. One stage, three jobs */}
      <Section id="what" tone="white">
        <SectionIntro locale={locale} title={c.stageT} />
        <div className="mt-10">
          <OutcomeStage
            tabs={c.tabs.map((t) => ({ key: t.key, label: t.label, title: t.title, body: t.body, need: t.need || undefined, link: <LinkButton href={L(t.href)} variant="quiet">{t.link}</LinkButton> }))}
            panels={[
              <KnowledgeSample key="k" rows={[...c.know] as never} sample={c.sample} />,
              <CalendarSample key="c" day={c.cal.day} slots={["9:00", "9:30", "10:00", "11:30"]} chosen={1} booked={[...c.cal.booked] as [string, string]} request={[...c.cal.request] as [string, string]} sample={c.sample} />,
              <RouteDiagram key="r" steps={[...c.route.steps]} fallback={c.route.fallback} />,
            ]}
          />
        </div>
      </Section>

      {/* 4. Business situations */}
      <Section id="industries" tone="canvas">
        <SectionIntro locale={locale} title={c.bizT} />
        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {c.big.map(([slug, ask, outcome, label]) => (
            <Link key={slug} href={L(`/for/${slug}`)} className={`group flex min-h-[220px] flex-col rounded-[20px] bg-ink p-6 text-white transition-transform duration-200 hover:-translate-y-0.5 ${focus}`}>
              <span className="text-[15px] font-semibold text-teal-300">{INDUSTRY_NAMES[locale][slug]}</span>
              <span className="mt-5 flex-1 text-[22px] font-semibold leading-[1.3]" dir="auto">&ldquo;{ask}&rdquo;</span>
              <span className="mt-6 flex items-center justify-between gap-3"><OutcomeBadge kind={outcome as Outcome}>{label}</OutcomeBadge><Icon name="arrow" className="h-5 w-5 text-[#B9C9C7] rtl:-scale-x-100" /></span>
            </Link>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          {c.small.map((s) => <Link key={s} href={L(`/for/${s}`)} className={`inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-[15px] font-semibold hover:border-ink/40 ${focus}`}>{INDUSTRY_NAMES[locale][s]}</Link>)}
          <Link href={L("/industries")} className={`inline-flex min-h-11 items-center gap-1.5 px-2 text-[15px] font-semibold text-teal-800 ${focus}`}>{c.allInd} <Icon name="arrow" className="h-4 w-4 rtl:-scale-x-100" /></Link>
        </div>
      </Section>

      {/* 5. Setup and tools */}
      <Section id="how" tone="white">
        <SectionIntro locale={locale} title={c.setupT} />
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {c.steps.map(([t, b], i) => (
            <li key={t} className="flex gap-4">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-ink text-[15px] font-semibold text-white tabular-nums">{i + 1}</span>
              <div><p className="text-[19px] font-semibold">{t}</p><p className="mt-1 text-[16px] leading-[1.55] text-slate">{b}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-col gap-4 rounded-2xl bg-canvas p-5 lg:flex-row lg:items-center">
          <p className="text-[15px] font-semibold text-slate lg:w-24">{c.toolsT}</p>
          <ul className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {c.tools.map(([logo, name, what]) => (
              <li key={name} className="flex items-start gap-2.5">
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/brands/${logo}.svg`} alt="" width={20} height={20} className="mt-0.5 h-5 w-5" />
                ) : <span className="mt-0.5 text-teal-800"><Icon name="spark" /></span>}
                <span><span className="block text-[15px] font-semibold">{name}</span><span className="block text-[14px] text-slate">{what}</span></span>
              </li>
            ))}
          </ul>
          <LinkButton href={L("/integrations")} variant="quiet">{c.seeInt}</LinkButton>
        </div>
      </Section>

      {/* 6. Trust */}
      <Section tone="sand">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className={h2Class(locale)}>{c.trustT}</h2>
            <p className="mt-4 text-[15px] text-slate">{COMPANY[locale]}</p>
            <p className="mt-2 flex flex-wrap gap-4 text-[15px]"><a href={`mailto:${SUPPORT_EMAIL}`} className={`font-semibold text-teal-800 underline underline-offset-4 ${focus}`} dir="ltr">{SUPPORT_EMAIL}</a><Link href="/legal/privacy" className={`font-semibold text-teal-800 underline underline-offset-4 ${focus}`}>{c.privacy}</Link></p>
          </div>
          <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {c.trust.map(([icon, t, b]) => (
              <li key={t} className="flex gap-3">
                <span className="mt-0.5 text-teal-800"><Icon name={icon as IconName} className="h-6 w-6" /></span>
                <div><p className="text-[17px] font-semibold">{t}</p><p className="mt-1 text-[15px] leading-[1.55] text-slate">{b}</p></div>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      {/* 7. Price */}
      <Section id="pricing" tone="white">
        <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:items-center">
          <div>
            <h2 className={h2Class(locale)}>{c.priceT}</h2>
            <p className="mt-3 text-[18px]">{c.from} <bdi dir="ltr" className="text-[28px] font-bold tabular-nums">$19</bdi>{c.mo}</p>
            <p className="mt-2 text-[15px] text-slate">{c.countNote}</p>
            <div className="mt-5"><LinkButton href={L("/pricing")} variant="ink">{c.compare}</LinkButton></div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {plans.map((p) => (
              <Link key={p.key} href={`${locale === "ar" ? "/ar" : ""}/signup?plan=${p.key}`} className={`rounded-2xl border border-line p-4 hover:border-ink/40 ${focus}`}>
                <p className="text-[15px] font-semibold">{p.name}</p>
                <p className="mt-2"><bdi dir="ltr" className="text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums">{p.price}</bdi><span className="text-[14px] text-slate">{c.mo}</span></p>
                <p className="mt-1.5 text-[15px] text-slate"><bdi dir="ltr" className="tabular-nums">{p.calls}</bdi> {c.calls}</p>
              </Link>
            ))}
          </div>
        </div>
      </Section>

      {/* 8. Questions */}
      <Section id="faq" tone="canvas">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <h2 className={h2Class(locale)}>{c.faqT}</h2>
          <FAQ items={[...c.faq]} locale={locale} />
        </div>
      </Section>

      {/* 9. Start */}
      <section className="bg-ink py-14 text-white sm:py-16">
        <Container className="flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <span className="hidden sm:block"><Doorway size={52} bar="#0A1A1F" /></span>
            <div>
              <h2 className={h2Class(locale)}>{c.endT}</h2>
              <p className="mt-2 text-[16px] text-[#B9C9C7]">{CLAIMS.trial[locale]}</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton href={signup} size="lg">{c.start}</LinkButton>
            <LinkButton href={L("/demo")} size="lg" variant="outlineDark" icon="play">{c.live}</LinkButton>
          </div>
        </Container>
      </section>
    </SiteShell>
  );
}
