import Link from "next/link";
import { Doorway } from "@/components/doorway";
import { BilingualShowcase, DemoPicker, SamplePlayer } from "@/components/site/interactive";
import { CalendarSample, DashboardSample, KnowledgeSample, MessagesSample, OutcomeCard, RouteDiagram } from "@/components/site/product";
import { LegacyAnchors } from "@/components/site/legacy-anchors";
import { SiteShell } from "@/components/site/shell";
import { Container, FAQ, Icon, LinkButton, Section, SectionIntro, display, h2Class, focus, type IconName } from "@/components/site/ui";
import { CLAIMS, SUPPORT_EMAIL, planRows } from "@/lib/site/claims";
import { INDUSTRY_NAMES, localePath, type Locale } from "@/lib/site/nav";

// The public home (master brief section 6). One story for an owner deciding: what it is, what
// the team gets after a call, the bilingual moment, proof by trying it, setup, price, questions.
// Every fact comes from lib/site/claims.ts; every written call is labelled a sample.

const C = {
  en: {
    eyebrow: "The AI receptionist for real businesses",
    h1: "Your phone rings. Hajib handles the next step.",
    lead: "Hajib answers your business calls in English and Arabic, handles routine questions and appointments, and sends your team the messages that need attention.",
    cta1: "Start free trial", cta2: "Hear Hajib in action",
    strip: ["14 days or 50 calls", "No card required", "Keep your number with forwarding"],
    rows: [
      { time: "10:42 AM", name: "Dana Whitfield", what: "Cake for Saturday, wants a callback", outcome: "message", label: "Message for you" },
      { time: "10:15 AM", name: "Omar Haddad", what: "Asked about gluten free bread", outcome: "answered", label: "Answered" },
      { time: "9:58 AM", name: "Unknown caller", what: "Opening hours on Sunday", outcome: "answered", label: "Answered" },
    ],
    recap: { name: "Dana Whitfield", phone: "(317) 555-0142", summary: "Wants a birthday cake for 20 people this Saturday. Asked if you can write a name on it.", facts: [["Pickup", "Saturday morning"], ["Size", "About 20 people"], ["Callback", "Before 5 PM today"]], outcome: "message", label: "Message captured", next: "Call Dana back to confirm price and flavor." },
    trust: [["forward", "Keep your number", "Forward your line to Hajib when you are ready. Stop forwarding anytime."], ["globe", "English and Arabic", "Callers can switch language in the same call."], ["mic", "Test before forwarding", "Talk to your receptionist in your browser first. Callers reach it only after you forward."]],
    tools: "Connect the tools you use", seeInt: "See integrations",
    outT: "A useful answer, not another voicemail.", outL: "See what your team receives after a call.", sample: "Sample",
    out: [
      { title: "A customer question, answered", outcome: "answered", label: "Answered", lines: [["Caller", "Omar H."], ["Asked", "Do you have gluten free bread?"], ["Answer", "Yes, on weekends, from your approved answers"]], foot: "No follow-up needed." },
      { title: "An appointment, booked", outcome: "confirmed", label: "Booked in calendar", lines: [["Caller", "Priya S."], ["Service", "Consultation, 30 min"], ["Time", "Thu 9:30 AM"]], foot: "Needs a connected Google or Outlook calendar. Without one, it becomes a request." },
      { title: "An urgent message, ready for your team", outcome: "attention", label: "Marked urgent", lines: [["Caller", "Sam R., (317) 555-0199"], ["Need", "Water heater leaking"], ["Asked for", "Someone today"]], foot: "Sent to your email with an urgent alert." },
    ],
    capT: "Let Hajib handle the routine. Stay close to the important.",
    caps: [
      { title: "Answers from information you approve", body: "Add your hours, services and common questions, or let Hajib read your website and suggest answers. Nothing is used until you approve it. A question it cannot answer becomes a message.", points: ["You approve every answer", "Unknown questions saved for review", "Says it is an AI on every call"], href: "/features/knowledge", link: "How approved answers work" },
      { title: "Books when your calendar is connected", body: "Connect Google Calendar or Microsoft Outlook and Hajib offers open times and books them during the call. Without a calendar, it takes the request and your team confirms.", points: ["Shows the difference between booked and requested", "Uses your business hours", "Works in English and Arabic"], href: "/features/appointments", link: "How booking works" },
      { title: "Routes calls and sends clear follow-ups", body: "Hajib transfers to the right person with who is calling and why. If no one picks up, it takes a message. After every call you get a short note by email.", points: ["Warm transfer on every plan", "Message if the transfer is not answered", "Daily and weekly digests"], href: "/features/call-routing", link: "How routing works" },
    ],
    know: [{ q: "Do you deliver?", a: "Yes, within five miles of the shop.", state: "approved", label: "Approved" }, { q: "Are you open on Eid?", a: "No approved answer yet. Saved for you to answer.", state: "review", label: "Needs review" }],
    cal: { day: "Thursday", booked: ["Booked", "Priya S., consultation, 9:30 AM"], request: ["Request", "No calendar connected: your team confirms"] },
    route: { steps: [{ icon: "phone", title: "Your number", note: "Calls forward to Hajib" }, { icon: "mic", title: "Hajib answers", note: "Finds out who is calling and why" }, { icon: "transfer", title: "Transfers to your team", note: "With a short intro first" }], fallback: { title: "No one picks up", note: "Hajib takes a message and emails it to you" } },
    biT: "Two languages. One conversation.", biL: "Callers can start in one language and finish in the other. Your team gets the note in the language you choose. Your dashboard language and the caller's language are separate.",
    biTabs: { hajib: "Hajib", caller: "Caller", sample: "Sample conversation, written example", note: "What your team receives" },
    bi: [
      { key: "ea", tab: "English to Arabic", lines: [{ who: "hajib", lang: "en", text: "Thanks for calling Northside Bakery. I'm the AI assistant. How can I help?" }, { who: "caller", lang: "en", text: "Hi, um, can I speak Arabic?" }, { who: "hajib", lang: "ar", text: "أكيد، تفضل. كيف أقدر أساعدك؟" }, { who: "caller", lang: "ar", text: "أبغى أطلب كيكة ليوم السبت." }, { who: "hajib", lang: "ar", text: "تمام. سأسجل طلبك ويتصل بك الفريق لتأكيد السعر." }], outcome: { title: "Cake order request for Saturday", rows: [["Caller language", "Arabic"], ["Pickup", "Saturday"], ["Next step", "Call back to confirm price"]], status: "Message for you" } },
      { key: "ae", tab: "Arabic to English", lines: [{ who: "hajib", lang: "ar", text: "السلام عليكم، وصلت إلى مخبز نورث سايد. أنا المساعد الذكي. كيف أساعدك؟" }, { who: "caller", lang: "en", text: "Sorry, English please. What time do you close today?" }, { who: "hajib", lang: "en", text: "Of course. We close at 8 PM today." }], outcome: { title: "Closing time question", rows: [["Caller language", "English"], ["Answer", "Closes at 8 PM"], ["Next step", "None needed"]], status: "Answered" } },
    ],
    voiceT: "Hear two of the 18 voices", voices: [["/voices/hamza-ar.mp3", "Hamza, Standard Arabic", "Recorded voice sample, 4 seconds", "ar"], ["/voices/ashley-en.mp3", "Ashley, American English", "Recorded voice sample, 4 seconds", "en"]],
    voicesLink: "Explore Hajib voices",
    indT: "Built for the calls your business gets.",
    ind: [["restaurants", "shop", "Order requests and catering questions"], ["home-services", "home", "New job requests while you are on a job"], ["salons", "cal", "Appointment requests and bookings"], ["wholesale", "box", "Reorders read back for your team"], ["masjids", "users", "Prayer times, programs and hall requests"], ["retail", "shop", "Hours, returns and product questions"]],
    allInd: "All industries",
    demoT: "Hear how Hajib answers.", demoL: "Talk to a sample business from your browser. No sign-up. Your microphone is used only after you press the button.",
    demoLabels: { pick: "Choose a sample business", talk: "Talk to Hajib now", privacy: "You are talking to a made-up business. Please don't share personal or sensitive information. The call ends on its own after 5 minutes.", after: "Try it for your own business" },
    demoNames: { restaurants: "Restaurant", clinics: "Clinic front desk", "home-services": "Plumbing and HVAC", salons: "Salon", masjids: "Masjid" },
    setT: "Your number stays yours. You decide when Hajib answers.",
    setSteps: [["Teach Hajib your business", "Greeting, hours and answers. It can read your website to start, and you approve each answer."], ["Test it yourself", "Call it from your browser, change anything, and try the voices."], ["Forward calls when you are ready", "Get a local number and forward your line to it. That is the moment callers start reaching Hajib."]],
    setNote: "You create an account and confirm your email first. Testing never changes your phone routing.",
    intT: "Works with your existing workflow.",
    ints: [["cal", "Booking", "Google Calendar, Microsoft Outlook", "Books when connected and the time is open."], ["users", "CRM", "HubSpot, GoHighLevel", "Sends callers and call notes."], ["forward", "Automation", "Zapier, Make", "Sends each finished call to your other tools."], ["spark", "AI assistant", "Claude, through MCP", "Ask about calls, or update answers and hours."]],
    trT: "Built to keep you in control.",
    tr: [["book", "Approved answers only", "Hajib answers from what you approved. Anything else becomes a message."], ["mic", "Honest with callers", "Every call starts with Hajib saying it is an AI."], ["forward", "You control forwarding", "Nothing reaches callers until you forward your line."], ["lock", "Clear about data", "Transcripts stay in your dashboard. Call audio is not recorded."]],
    trNote: "Questions before you start?", trMail: "Email the team",
    priceT: "One feature set. Choose your call allowance.", month: "/mo", calls: "calls a month", compare: "Compare plans",
    priceNote: "Every plan has every feature.",
    faqT: "Questions owners ask first",
    faq: [
      ["Do I keep my current phone number?", "Yes. Hajib gives you a local number, and you forward your current line to it, either all calls or only the ones you miss. You can stop forwarding anytime. Number porting is not offered."],
      ["Does it answer every call, or only missed ones?", "Whichever calls your phone forwards to it. Many owners forward only when they cannot pick up, or after hours."],
      ["How does the free trial work?", `${CLAIMS.trial.en} Every feature is included.`],
      ["What counts as a call?", CLAIMS.counting.en],
      ["What if I run out of calls?", CLAIMS.atLimit.en],
      ["What if Hajib doesn't know the answer?", "It says it will pass the question on, takes the caller's details, and saves the question so you can add an answer."],
      ["Can it transfer a call to me?", CLAIMS.transfer.en],
      ["Is my data private?", "Each business's data is kept separate. Transcripts and notes are visible only to your team. Call audio is not recorded. Hajib is not HIPAA compliant."],
    ] as Array<[string, string]>,
    endT: "Let your phone work while you do.", endCta2: "Hear Hajib",
  },
  ar: {
    eyebrow: "موظف الاستقبال الذكي للأعمال الحقيقية",
    h1: "يرنّ هاتفك. وحاجب يتولّى الخطوة التالية.",
    lead: "حاجب يرد على مكالمات عملك بالعربية والإنجليزية، ويجيب عن الأسئلة المعتادة، ويساعد في حجز المواعيد، ويوصل لفريقك ما يحتاج متابعة.",
    cta1: "ابدأ التجربة المجانية", cta2: "اسمع حاجب وهو يرد",
    strip: ["١٤ يومًا أو ٥٠ مكالمة", "بدون بطاقة", "احتفظ برقمك عبر تحويل المكالمات"],
    rows: [
      { time: "10:42 AM", name: "سارة الحربي", what: "كيكة ليوم السبت، تريد اتصالًا", outcome: "message", label: "رسالة لك" },
      { time: "10:15 AM", name: "عمر حداد", what: "سأل عن خبز بدون غلوتين", outcome: "answered", label: "تمت الإجابة" },
      { time: "9:58 AM", name: "متصل غير معروف", what: "مواعيد العمل يوم الأحد", outcome: "answered", label: "تمت الإجابة" },
    ],
    recap: { name: "سارة الحربي", phone: "(317) 555-0142", summary: "تريد كيكة عيد ميلاد لعشرين شخصًا يوم السبت، وسألت إن كان بالإمكان كتابة اسم عليها.", facts: [["الاستلام", "صباح السبت"], ["الحجم", "حوالي ٢٠ شخصًا"], ["الاتصال", "قبل الخامسة مساءً"]], outcome: "message", label: "تم أخذ الرسالة", next: "اتصل بسارة لتأكيد السعر والنكهة." },
    trust: [["forward", "احتفظ برقمك", "حوّل خطك إلى حاجب حين تكون جاهزًا، وأوقف التحويل متى شئت."], ["globe", "العربية والإنجليزية", "يستطيع المتصل تغيير اللغة في المكالمة نفسها."], ["mic", "جرّب قبل التحويل", "كلّم موظف الاستقبال من متصفحك أولًا. لا يصل إليه المتصلون إلا بعد التحويل."]],
    tools: "اربطه بالأدوات التي تستخدمها", seeInt: "اطّلع على الربط",
    outT: "إجابة مفيدة، لا بريدًا صوتيًا آخر.", outL: "هذا ما يصل فريقك بعد المكالمة.", sample: "مثال",
    out: [
      { title: "سؤال عميل، تمت الإجابة عنه", outcome: "answered", label: "تمت الإجابة", lines: [["المتصل", "عمر ح."], ["السؤال", "هل عندكم خبز بدون غلوتين؟"], ["الإجابة", "نعم، في نهاية الأسبوع، من إجاباتك المعتمدة"]], foot: "لا يحتاج متابعة." },
      { title: "موعد، تم حجزه", outcome: "confirmed", label: "محجوز في التقويم", lines: [["المتصل", "بريا س."], ["الخدمة", "استشارة، ٣٠ دقيقة"], ["الوقت", "الخميس ٩:٣٠ ص"]], foot: "يحتاج تقويم جوجل أو أوتلوك مربوطًا. بدونه يصبح طلب موعد." },
      { title: "رسالة عاجلة، جاهزة لفريقك", outcome: "attention", label: "عاجل", lines: [["المتصل", "سام ر."], ["الحاجة", "تسرّب من سخان الماء"], ["الطلب", "فني اليوم"]], foot: "تصل إلى بريدك مع تنبيه عاجل." },
    ],
    capT: "دع حاجب يتولى المعتاد، وابقَ قريبًا من المهم.",
    caps: [
      { title: "يجيب من المعلومات التي تعتمدها", body: "أضف مواعيدك وخدماتك وأكثر الأسئلة، أو دع حاجب يقرأ موقعك ويقترح إجابات. لا يُستخدم شيء قبل موافقتك. والسؤال الذي لا يعرف إجابته يصبح رسالة.", points: ["توافق على كل إجابة", "الأسئلة الجديدة تُحفظ لمراجعتك", "يقول إنه مساعد ذكي في كل مكالمة"], href: "/features/knowledge", link: "كيف تعمل الإجابات المعتمدة" },
      { title: "يحجز حين يكون تقويمك مربوطًا", body: "اربط تقويم جوجل أو أوتلوك، فيعرض حاجب الأوقات المتاحة ويحجزها أثناء المكالمة. وبدون تقويم يأخذ الطلب ويؤكده فريقك.", points: ["يفرّق بين الموعد المحجوز والطلب", "يلتزم بمواعيد عملك", "بالعربية والإنجليزية"], href: "/features/appointments", link: "كيف يعمل الحجز" },
      { title: "يحوّل المكالمات ويرسل متابعة واضحة", body: "يحوّل حاجب المكالمة إلى الشخص المناسب ويخبره من المتصل ولماذا. وإن لم يرد أحد يأخذ رسالة. وبعد كل مكالمة تصلك ملاحظة قصيرة بالبريد.", points: ["تحويل مع تعريف في كل الخطط", "رسالة إذا لم يُرد على التحويل", "ملخص يومي وأسبوعي"], href: "/features/call-routing", link: "كيف يعمل التحويل" },
    ],
    know: [{ q: "هل عندكم توصيل؟", a: "نعم، ضمن ثمانية كيلومترات من المحل.", state: "approved", label: "معتمدة" }, { q: "هل تفتحون يوم العيد؟", a: "لا توجد إجابة معتمدة بعد. حُفظ السؤال لتجيب عنه.", state: "review", label: "تحتاج مراجعة" }],
    cal: { day: "الخميس", booked: ["محجوز", "بريا س.، استشارة، ٩:٣٠ ص"], request: ["طلب", "بدون تقويم مربوط: يؤكده فريقك"] },
    route: { steps: [{ icon: "phone", title: "رقمك", note: "تتحول المكالمات إلى حاجب" }, { icon: "mic", title: "حاجب يرد", note: "يعرف من المتصل ولماذا" }, { icon: "transfer", title: "يحوّل لفريقك", note: "مع تعريف قصير أولًا" }], fallback: { title: "لم يرد أحد", note: "يأخذ حاجب رسالة ويرسلها إلى بريدك" } },
    biT: "لغتان في مكالمة واحدة.", biL: "يستطيع المتصل أن يبدأ بلغة ويكمل بالأخرى، ويصل فريقك الملخص باللغة التي تختارها. لغة لوحة التحكم منفصلة عن لغة المتصل.",
    biTabs: { hajib: "حاجب", caller: "المتصل", sample: "مثال مكتوب لمحادثة", note: "ما يصل فريقك" },
    bi: [
      { key: "ae", tab: "من العربية إلى الإنجليزية", lines: [{ who: "hajib", lang: "ar", text: "السلام عليكم، وصلت إلى مخبز نورث سايد. أنا المساعد الذكي. كيف أساعدك؟" }, { who: "caller", lang: "en", text: "Sorry, English please. What time do you close today?" }, { who: "hajib", lang: "en", text: "Of course. We close at 8 PM today." }], outcome: { title: "سؤال عن وقت الإغلاق", rows: [["لغة المتصل", "الإنجليزية"], ["الإجابة", "يُغلق الساعة ٨ مساءً"], ["الخطوة التالية", "لا شيء"]], status: "تمت الإجابة" } },
      { key: "ea", tab: "من الإنجليزية إلى العربية", lines: [{ who: "hajib", lang: "en", text: "Thanks for calling Northside Bakery. I'm the AI assistant. How can I help?" }, { who: "caller", lang: "en", text: "Hi, um, can I speak Arabic?" }, { who: "hajib", lang: "ar", text: "أكيد، تفضل. كيف أقدر أساعدك؟" }, { who: "caller", lang: "ar", text: "أبغى أطلب كيكة ليوم السبت." }, { who: "hajib", lang: "ar", text: "تمام. سأسجل طلبك ويتصل بك الفريق لتأكيد السعر." }], outcome: { title: "طلب كيكة ليوم السبت", rows: [["لغة المتصل", "العربية"], ["الاستلام", "السبت"], ["الخطوة التالية", "اتصال لتأكيد السعر"]], status: "رسالة لك" } },
    ],
    voiceT: "اسمع صوتين من أصل ١٨", voices: [["/voices/hamza-ar.mp3", "حمزة، عربية فصحى", "عينة صوتية مسجلة، ٤ ثوانٍ", "ar"], ["/voices/ashley-en.mp3", "Ashley، إنجليزية أمريكية", "عينة صوتية مسجلة، ٤ ثوانٍ", "en"]],
    voicesLink: "استكشف أصوات حاجب",
    indT: "مصمَّم للمكالمات التي تصل عملك.",
    ind: [["restaurants", "shop", "طلبات الأكل وأسئلة المناسبات"], ["home-services", "home", "طلبات أعمال جديدة وأنت في عمل"], ["salons", "cal", "طلبات المواعيد والحجوزات"], ["wholesale", "box", "طلبات إعادة الشراء مقروءة لفريقك"], ["masjids", "users", "مواقيت الصلاة والبرامج وحجز القاعة"], ["retail", "shop", "المواعيد والاسترجاع وأسئلة المنتجات"]],
    allInd: "كل القطاعات",
    demoT: "اسمع كيف يرد حاجب.", demoL: "كلّم نشاطًا تجريبيًا من متصفحك، بدون تسجيل. لا يُستخدم الميكروفون إلا بعد أن تضغط الزر.",
    demoLabels: { pick: "اختر نشاطًا تجريبيًا", talk: "كلّم حاجب الآن", privacy: "أنت تتحدث مع نشاط تجريبي. من فضلك لا تشارك معلومات شخصية أو حساسة. تنتهي المكالمة تلقائيًا بعد ٥ دقائق.", after: "جرّبه لنشاطك أنت" },
    demoNames: { restaurants: "مطعم", clinics: "استقبال عيادة", "home-services": "سباكة وتكييف", salons: "صالون", masjids: "مسجد" },
    setT: "رقمك يبقى لك، وأنت تقرر متى يرد حاجب.",
    setSteps: [["عرّف حاجب بنشاطك", "الترحيب والمواعيد والإجابات. يمكنه قراءة موقعك للبداية، وتوافق على كل إجابة."], ["جرّبه بنفسك", "كلّمه من متصفحك، وغيّر ما تريد، وجرّب الأصوات."], ["حوّل المكالمات حين تكون جاهزًا", "خذ رقمًا محليًا وحوّل خطك إليه. عندها فقط يبدأ المتصلون بالوصول إلى حاجب."]],
    setNote: "تنشئ حسابًا وتؤكد بريدك أولًا. التجربة لا تغيّر تحويل هاتفك أبدًا.",
    intT: "يعمل مع أدواتك الحالية.",
    ints: [["cal", "الحجز", "تقويم جوجل، أوتلوك", "يحجز بعد الربط إذا كان الوقت متاحًا."], ["users", "أنظمة العملاء", "HubSpot، GoHighLevel", "يرسل المتصلين وملاحظات المكالمات."], ["forward", "الأتمتة", "Zapier، Make", "يرسل كل مكالمة منتهية إلى أدواتك الأخرى."], ["spark", "المساعد الذكي", "Claude عبر MCP", "اسأل عن المكالمات، أو عدّل الإجابات والمواعيد."]],
    trT: "مصمَّم لتبقى أنت المتحكم.",
    tr: [["book", "إجابات معتمدة فقط", "يجيب حاجب مما اعتمدته، وأي شيء آخر يصبح رسالة."], ["mic", "صادق مع المتصلين", "تبدأ كل مكالمة بأن يقول حاجب إنه مساعد ذكي."], ["forward", "أنت تتحكم بالتحويل", "لا يصل شيء إلى المتصلين حتى تحوّل خطك."], ["lock", "واضح في البيانات", "نصوص المكالمات في لوحتك فقط، والصوت لا يُسجَّل."]],
    trNote: "لديك أسئلة قبل البدء؟", trMail: "راسل الفريق",
    priceT: "الميزات نفسها في كل خطة. اختر عدد المكالمات.", month: "/شهريًا", calls: "مكالمة شهريًا", compare: "قارن الخطط",
    priceNote: "كل خطة فيها كل الميزات.",
    faqT: "أول ما يسأله أصحاب الأعمال",
    faq: [
      ["هل أحتفظ برقم هاتفي الحالي؟", "نعم. يعطيك حاجب رقمًا محليًا، وتحوّل خطك الحالي إليه، كل المكالمات أو التي لا ترد عليها فقط. وتستطيع إيقاف التحويل متى شئت. نقل الرقم غير متاح."],
      ["هل يرد على كل المكالمات أم الفائتة فقط؟", "يرد على المكالمات التي يحوّلها هاتفك إليه. كثير من أصحاب الأعمال يحوّلون فقط حين لا يستطيعون الرد، أو بعد الدوام."],
      ["كيف تعمل التجربة المجانية؟", `${CLAIMS.trial.ar} كل الميزات مشمولة.`],
      ["ما الذي يُحسب مكالمة؟", CLAIMS.counting.ar],
      ["ماذا لو انتهت مكالماتي؟", CLAIMS.atLimit.ar],
      ["ماذا لو لم يعرف حاجب الإجابة؟", "يقول إنه سينقل السؤال، ويأخذ بيانات المتصل، ويحفظ السؤال لتضيف له إجابة."],
      ["هل يحوّل المكالمة إليّ؟", CLAIMS.transfer.ar],
      ["هل بياناتي خاصة؟", "بيانات كل نشاط منفصلة. النصوص والملاحظات يراها فريقك فقط، وصوت المكالمة لا يُسجَّل. حاجب غير متوافق مع HIPAA."],
    ] as Array<[string, string]>,
    endT: "دع هاتفك يعمل وأنت تعمل.", endCta2: "اسمع حاجب",
  },
} as const;

const DEMOS = ["restaurants", "clinics", "home-services", "salons", "masjids"] as const;

export function HomePage({ locale }: { locale: Locale }) {
  const c = C[locale];
  const L = (p: string) => localePath(locale, p);
  const signup = locale === "ar" ? "/signup?lang=ar" : "/signup";
  const plans = planRows(locale);
  return (
    <SiteShell locale={locale} path="/" dark>
      <LegacyAnchors prefix={locale === "ar" ? "/ar" : ""} />
      {/* S01 hero */}
      <section className="relative overflow-hidden bg-ink pb-16 pt-28 text-white lg:pb-20 lg:pt-36">
        <div aria-hidden className="pointer-events-none absolute end-[-10%] top-[10%] h-[600px] w-[700px] rounded-full bg-[radial-gradient(closest-side,rgba(0,184,156,.12),transparent)]" />
        <Container className="relative grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="text-[15px] font-semibold text-teal-300">{c.eyebrow}</p>
            <h1 className={`mt-4 text-balance font-bold ${locale === "ar" ? "text-[36px] sm:text-[46px] lg:text-[52px]" : "text-[40px] sm:text-[52px] lg:text-[clamp(44px,4.1vw,60px)]"} ${display(locale)}`}>{c.h1}</h1>
            <p className="mt-5 max-w-[52ch] text-[18px] leading-[1.6] text-[#B9C9C7] sm:text-[19px]">{c.lead}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <LinkButton href={signup} size="lg">{c.cta1}</LinkButton>
              <LinkButton href="#demo" size="lg" variant="outlineDark" icon="play">{c.cta2}</LinkButton>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px] text-[#B9C9C7]">
              {c.strip.map((s) => <li key={s} className="flex items-center gap-1.5"><Icon name="check" className="h-4 w-4 text-teal-300" />{s}</li>)}
            </ul>
          </div>
          <DashboardSample locale={locale} rows={[...c.rows] as never} recap={c.recap as never} />
        </Container>
      </section>

      {/* S02 trust strip + tools */}
      <section className="border-b border-line bg-white py-10">
        <Container>
          <ul className="grid gap-6 md:grid-cols-3">
            {c.trust.map(([icon, t, b]) => (
              <li key={t} className="flex gap-3">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-mint text-mint-ink"><Icon name={icon} /></span>
                <div><p className="text-[16px] font-semibold">{t}</p><p className="text-[15px] leading-[1.5] text-slate">{b}</p></div>
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-6">
            <p className="text-[14px] font-semibold text-slate">{c.tools}</p>
            {[["google", "Google Calendar"], ["hubspot", "HubSpot"], ["zapier", "Zapier"], ["make", "Make"]].map(([f, n]) => (
              <span key={f} className="inline-flex items-center gap-2 text-[15px] font-medium text-ink/80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/brands/${f}.svg`} alt="" width={20} height={20} className="h-5 w-5" />{n}
              </span>
            ))}
            <Link href={L("/integrations")} className={`ms-auto text-[15px] font-semibold text-teal-800 underline underline-offset-4 ${focus}`}>{c.seeInt}</Link>
          </div>
        </Container>
      </section>

      {/* S03 outcomes */}
      <Section id="what" tone="canvas">
        <SectionIntro locale={locale} title={c.outT} lead={c.outL} />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {c.out.map((o) => <OutcomeCard key={o.title} title={o.title} outcome={o.outcome} label={o.label} lines={[...o.lines] as Array<[string, string]>} foot={o.foot} sample={c.sample} />)}
        </div>
      </Section>

      {/* S04 three capabilities */}
      <Section tone="white">
        <SectionIntro locale={locale} title={c.capT} />
        <div className="mt-12 space-y-16 lg:space-y-20">
          {c.caps.map((cap, i) => (
            <div key={cap.title} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
              <div className={i % 2 ? "lg:order-2" : ""}>
                <h3 className={`text-[24px] font-semibold leading-[1.24] sm:text-[27px] ${locale === "ar" ? "font-display-ar" : "tracking-[-0.02em]"}`}>{cap.title}</h3>
                <p className="mt-3 text-[17px] leading-[1.6] text-slate">{cap.body}</p>
                <ul className="mt-5 space-y-2">
                  {cap.points.map((p) => <li key={p} className="flex gap-2 text-[16px]"><Icon name="check" className="mt-1 h-4 w-4 text-teal-700" />{p}</li>)}
                </ul>
                <div className="mt-5"><LinkButton href={L(cap.href)} variant="quiet">{cap.link}</LinkButton></div>
              </div>
              <div>
                {i === 0 ? <KnowledgeSample rows={[...c.know] as never} sample={c.sample} /> : null}
                {i === 1 ? <CalendarSample day={c.cal.day} slots={["9:00", "9:30", "10:00", "11:30"]} chosen={1} booked={[...c.cal.booked] as [string, string]} request={[...c.cal.request] as [string, string]} sample={c.sample} /> : null}
                {i === 2 ? <RouteDiagram steps={[...c.route.steps]} fallback={c.route.fallback} /> : null}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* S05 bilingual signature */}
      <section className="relative overflow-hidden bg-ink py-16 text-white sm:py-24">
        <div aria-hidden className="pointer-events-none absolute start-[-10%] top-0 h-[500px] w-[600px] rounded-full bg-[radial-gradient(closest-side,rgba(0,184,156,.10),transparent)]" />
        <Container className="relative">
          <SectionIntro locale={locale} title={c.biT} lead={c.biL} dark />
          <div className="mt-10"><BilingualShowcase pairs={c.bi as never} labels={c.biTabs} /></div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:w-2/3">
            {c.voices.map(([src, label, note, lang]) => <SamplePlayer key={src} src={src} label={label} note={note} lang={lang} dark />)}
          </div>
          <div className="mt-6"><LinkButton href={L("/voices")} variant="outlineDark">{c.voicesLink}</LinkButton></div>
        </Container>
      </section>

      {/* S06 industries */}
      <Section id="industries" tone="sand">
        <SectionIntro locale={locale} title={c.indT} />
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {c.ind.map(([slug, icon, line]) => (
            <Link key={slug} href={L(`/for/${slug}`)} className={`group flex items-start gap-4 rounded-2xl border border-sand-2 bg-white p-5 transition-transform duration-200 hover:-translate-y-0.5 ${focus}`}>
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-mint text-mint-ink"><Icon name={icon as IconName} /></span>
              <span>
                <span className="block text-[18px] font-semibold">{INDUSTRY_NAMES[locale][slug]}</span>
                <span className="mt-1 block text-[15px] text-slate">{line}</span>
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-6"><LinkButton href={L("/industries")} variant="quiet">{c.allInd}</LinkButton></div>
      </Section>

      {/* S07 demo */}
      <Section id="demo" tone="canvas">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-start">
          <SectionIntro locale={locale} title={c.demoT} lead={c.demoL} />
          <DemoPicker options={DEMOS.map((d) => [d, c.demoNames[d]])} locale={locale} labels={c.demoLabels} startHref={signup} />
        </div>
      </Section>

      {/* S08 setup */}
      <Section id="how" tone="white">
        <SectionIntro locale={locale} title={c.setT} />
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {c.setSteps.map(([t, b], i) => (
            <li key={t} className="rounded-2xl border border-line bg-canvas p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-[15px] font-semibold text-white tabular-nums">{i + 1}</span>
              <p className="mt-4 text-[19px] font-semibold">{t}</p>
              <p className="mt-2 text-[16px] leading-[1.55] text-slate">{b}</p>
            </li>
          ))}
        </ol>
        <p className="mt-5 flex items-start gap-2 text-[15px] text-slate"><Icon name="shield" className="mt-0.5 h-4 w-4 text-teal-800" />{c.setNote}</p>
      </Section>

      {/* S09 integrations */}
      <Section tone="canvas">
        <SectionIntro locale={locale} title={c.intT} />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.ints.map(([icon, g, names, what]) => (
            <div key={g} className="rounded-2xl border border-line bg-white p-5">
              <span className="text-teal-800"><Icon name={icon} className="h-6 w-6" /></span>
              <p className="mt-3 text-[14px] font-semibold text-slate">{g}</p>
              <p className="mt-1 text-[17px] font-semibold">{names}</p>
              <p className="mt-2 text-[15px] text-slate">{what}</p>
            </div>
          ))}
        </div>
        <div className="mt-6"><LinkButton href={L("/integrations")} variant="quiet">{c.seeInt}</LinkButton></div>
      </Section>

      {/* S10 trust */}
      <Section tone="sand">
        <SectionIntro locale={locale} title={c.trT} />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.tr.map(([icon, t, b]) => (
            <div key={t} className="rounded-2xl bg-white p-5">
              <span className="text-teal-800"><Icon name={icon} className="h-6 w-6" /></span>
              <p className="mt-3 text-[17px] font-semibold">{t}</p>
              <p className="mt-2 text-[15px] leading-[1.55] text-slate">{b}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-[16px]">{c.trNote} <a href={`mailto:${SUPPORT_EMAIL}`} className={`font-semibold text-teal-800 underline underline-offset-4 ${focus}`}>{c.trMail}</a> <bdi dir="ltr" className="text-slate">{SUPPORT_EMAIL}</bdi></p>
      </Section>

      {/* S11 pricing preview */}
      <Section id="pricing" tone="white">
        <SectionIntro locale={locale} title={c.priceT} lead={`${c.priceNote} ${CLAIMS.counting[locale]}`} />
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((p) => (
            <Link key={p.key} href={`/signup?plan=${p.key}${locale === "ar" ? "&lang=ar" : ""}`} className={`rounded-2xl border border-line bg-white p-5 hover:border-ink/40 ${focus}`}>
              <p className="text-[16px] font-semibold">{p.name}</p>
              <p className="mt-3"><bdi dir="ltr" className="text-[44px] font-bold leading-none tracking-[-0.03em] tabular-nums">{p.price}</bdi><span className="text-[16px] text-slate">{c.month}</span></p>
              <p className="mt-2 text-[16px] font-semibold"><bdi dir="ltr" className="tabular-nums">{p.calls}</bdi> {c.calls}</p>
            </Link>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <LinkButton href={L("/pricing")} variant="ink">{c.compare}</LinkButton>
          <p className="text-[15px] text-slate">{CLAIMS.trial[locale]}</p>
        </div>
      </Section>

      {/* S12 FAQ + final CTA */}
      <Section id="faq" tone="canvas">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <h2 className={h2Class(locale)}>{c.faqT}</h2>
          <FAQ items={[...c.faq]} locale={locale} />
        </div>
      </Section>
      <section className="bg-ink py-16 text-white sm:py-20">
        <Container className="flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5">
            <span className="hidden sm:block"><Doorway size={56} bar="#0A1A1F" /></span>
            <div>
              <h2 className={h2Class(locale)}>{c.endT}</h2>
              <p className="mt-2 text-[16px] text-[#B9C9C7]">{CLAIMS.trial[locale]}</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <LinkButton href={signup} size="lg">{c.cta1}</LinkButton>
            <LinkButton href="#demo" size="lg" variant="outlineDark" icon="play">{c.endCta2}</LinkButton>
          </div>
        </Container>
      </section>
    </SiteShell>
  );
}
