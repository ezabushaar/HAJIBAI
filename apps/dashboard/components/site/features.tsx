import Link from "next/link";
import { CalendarSample, KnowledgeSample, MessagesSample, RouteDiagram, DashboardSample } from "@/components/site/product";
import { HomeBento } from "@/components/site/home-bento";
import { PageHero, Shot, SiteEnd, h1Big, h2Big } from "@/components/site/kit";
import { SiteShell } from "@/components/site/shell";
import { Container, Crumbs, FAQ, Icon, LinkButton, Section, SectionIntro, TrustNotice, display, focus, type IconName } from "@/components/site/ui";
import { CLAIMS } from "@/lib/site/claims";
import { localePath, type Locale } from "@/lib/site/nav";

// Feature pages (brief 7.1): one buying question each. Hero, "when, Hajib, you get", three uses,
// the controls and fallbacks, related questions, plans line, final call to action.

export const FEATURE_SLUGS = ["call-answering", "call-routing", "appointments", "messages", "knowledge"] as const;
export type FeatureSlug = (typeof FEATURE_SLUGS)[number];

type F = {
  icon: IconName; name: string; h1: string; lead: string;
  flow: [string, string, string];
  uses: Array<[string, string]>;
  controlT: string; control: string[];
  notice?: [string, string];
  faq: Array<[string, string]>;
};

const W = {
  en: { product: "Product", when: "When", hajib: "Hajib", you: "Your team receives", usesT: "Where it helps", controlT: "You stay in control", faqT: "Frequently asked questions", related: "Related features", start: "Start free trial", hear: "Try a live demo", sample: "Sample", plans: "Included on every plan, from $19 a month.", seePlans: "See plans" },
  ar: { product: "المنتج", when: "عندما", hajib: "حاجب", you: "ما يصل إلى فريقك", usesT: "أين يفيد", controlT: "تبقى أنت المتحكم", faqT: "الأسئلة الشائعة", related: "ميزات مرتبطة", start: "ابدأ تجربتك المجانية", hear: "جرّب مكالمة مباشرة", sample: "مثال", plans: "مشمولة في كل الخطط، من 19 دولارًا شهريًا.", seePlans: "اطّلع على الخطط" },
};

const FEAT: Record<Locale, Record<FeatureSlug, F>> = {
  en: {
    "call-answering": {
      icon: "phone", name: "Call answering", h1: "Answer calls when you're busy or closed.",
      lead: "Hajib answers the calls you forward to it, introduces itself as an AI assistant, answers using your approved business information, and takes a message for anything else.",
      flow: ["A customer calls while you're busy", "Greets them and answers from your business information", "A call summary, or a message to follow up"],
      uses: [["After hours", "Forward calls when you close, so callers still get an answer in the evening and on weekends."], ["When you're busy", "Forward only the calls you miss, and Hajib picks up the ones you can't."], ["All day", "Forward every call, and Hajib transfers the ones your team should take."]],
      controlT: "You control forwarding",
      control: ["You get a local Hajib number and forward your current line to it.", "Try it from your browser first. Testing doesn't change your phone line.", "Turn forwarding off anytime and your phone works as before.", "Number porting is not currently available."],
      notice: ["Not an emergency line", CLAIMS.emergency.en],
      faq: [["Will callers know it is an AI?", CLAIMS.disclosure.en], ["Which calls does it answer?", "The calls your phone forwards to it: all calls, missed calls or after-hours calls, depending on how you set forwarding up with your carrier."], ["What if it doesn't know the answer?", "It takes the caller's name, number and question, and saves the question for you to review."]],
    },
    "call-routing": {
      icon: "transfer", name: "Call routing", h1: "Send the right calls to the right person.",
      lead: "Hajib finds out who is calling and why, then transfers the call to your team with a short introduction (a warm transfer). If the transfer isn't answered, it can take a message instead.",
      flow: ["A caller needs a person", "Introduces the caller and the reason before connecting", "A connected call, or a message if no one answers"],
      uses: [["Urgent service requests", "A leaking pipe or a same-day request goes to the team member you've set as on call."], ["Sales and orders", "New inquiries go to whoever handles them, with the details already gathered."], ["Existing customers", "Callers asking for someone by name are transferred, or can leave a message for them."]],
      controlT: "You decide where calls go",
      control: ["Set who can receive transfers and when.", "Your team hears who is calling and why before the caller is connected.", "If the transfer isn't answered, Hajib tells the caller and can take a message.", "Transfers follow the availability you set."],
      notice: ["Transfers need someone to answer", "If no one picks up, Hajib can take a message and notify your team."],
      faq: [["Is call transfer on every plan?", "Yes. Call transfers are included on every plan."], ["Can I listen in or take over?", "Yes. From your dashboard you can listen to a live call or take it over."], ["Does it handle emergencies?", CLAIMS.emergency.en]],
    },
    appointments: {
      icon: "cal", name: "Appointments", h1: "Book appointments while you serve customers.",
      lead: "Connect Google Calendar or Microsoft Outlook and Hajib books open times during the call. Without a connected calendar, it takes the request and your team confirms.",
      flow: ["A caller asks for a time", "Checks open times and books, or takes a request", "A booked appointment, or a request to confirm"],
      uses: [["Salons and barbers", "Service, preferred day and time, booked while the caller is on the line."], ["Offices", "Administrative appointment requests for your team."], ["Estimates and visits", "Home service visits and property showings, sent to your team as requests."]],
      controlT: "Booked and requested are clearly marked",
      control: ["Booked means it's on your calendar. Requested means your team still needs to confirm.", "Hajib checks your business hours and open calendar times before offering a slot.", "The caller's name and number are added to the appointment.", "Changes and cancellations go to your team as messages."],
      notice: ["Booking needs a connected calendar", "Google Calendar and Microsoft Outlook are supported. Keep your calendar and business hours current so Hajib offers the right times. Without a connected calendar, booking calls become requests."],
      faq: [["Which calendars are supported?", "Google Calendar and Microsoft Outlook."], ["Can it cancel or move appointments?", "It takes the change as a message for your team."], ["Does it text the caller?", "No. Text messages to callers are not currently available."]],
    },
    messages: {
      icon: "note", name: "Messages and summaries", h1: "Know who called and what needs follow-up.",
      lead: "After each call you get a short summary: who called, what they needed and what happens next. Priority calls are flagged. You can read the transcript when transcription is on.",
      flow: ["A call ends", "Writes a summary and marks what needs follow-up", "An email, and a clear list in your dashboard"],
      uses: [["Callbacks", "A list of people waiting to hear back, with their number and reason."], ["Priority and dissatisfied callers", "Flagged at the top, with an email alert."], ["Daily and weekly reports", "One email with what happened, instead of checking all day."]],
      controlT: "Clear summaries, organized follow-up",
      control: ["Mark messages as handled or awaiting follow-up.", "Choose who on your team gets emails and alerts.", "Call audio is not recorded. Transcripts are saved when transcription is on.", "Summaries can go to HubSpot, GoHighLevel, Zapier or Make."],
      faq: [["Do I get an email for every call?", "Yes, by default. You can choose who receives them."], ["Can I read the whole call?", "Yes. The transcript is in your dashboard when transcription is on."], ["How am I notified?", "By email. SMS alerts are not currently available."]],
    },
    knowledge: {
      icon: "book", name: "Approved answers", h1: "Teach Hajib the information your customers need.",
      lead: "Hajib answers using the business information you review and approve. Add answers yourself, or let it read your website and suggest some. Unanswered questions are saved for you to review.",
      flow: ["A caller asks a question", "Answers from your approved information", "An answer, or a saved question for you to review"],
      uses: [["Hours and location", "Opening times, holidays, parking, directions."], ["Services and prices", "What you offer and the prices you choose to share."], ["Policies", "Returns, deposits, delivery areas, what to bring."]],
      controlT: "You review answers before Hajib uses them",
      control: ["Website reading suggests answers. You approve, edit or reject each one.", "Only approved answers are used on calls.", "Questions callers ask are saved without their name or number, so you can add answers.", "Update an answer anytime and later calls use the new version."],
      notice: ["AI can make mistakes", "Hajib uses your approved information and saves questions it can't answer. Speech recognition can mishear, so review important messages and keep answers short and clear."],
      faq: [["What does website reading do?", CLAIMS.website.en], ["How many answers should I add?", "Start with the questions your customers ask most. Short, clear answers work best."], ["Can I update answers with Claude?", "Yes. With Claude connected, you can add and edit answers by chat."]],
    },
  },
  ar: {
    "call-answering": {
      icon: "phone", name: "الرد على المكالمات", h1: "ردّ على مكالمات عملك حتى عندما تكون مشغولًا.",
      lead: "يرد حاجب على المكالمات التي تحوّلها إليه، ويعرّف نفسه بأنه مساعد يعمل بالذكاء الاصطناعي، ويجيب من معلومات نشاطك المعتمدة، ويسجّل رسالة في أي أمر آخر.",
      flow: ["يتصل عميل وأنت مشغول", "يرحّب به ويجيب من معلومات نشاطك", "ملخص للمكالمة، أو رسالة تستدعي المتابعة"],
      uses: [["بعد الدوام", "حوّل المكالمات عند الإغلاق، ليتلقى عملاؤك ردًا في المساء وعطلة نهاية الأسبوع."], ["عندما تكون مشغولًا", "حوّل المكالمات الفائتة فقط، ليتولى حاجب المكالمات التي تفوتك."], ["طوال اليوم", "حوّل كل المكالمات، ويحوّل حاجب إلى فريقك ما يحتاج إليهم."]],
      controlT: "تشغيل التحويل وإيقافه بيدك",
      control: ["تحصل على رقم محلي من حاجب وتحوّل خطك الحالي إليه.", "جرّبه من متصفحك أولًا، فالتجربة لا تغيّر شيئًا في خط هاتفك.", "أوقف التحويل متى شئت ليعود هاتفك كما كان.", "نقل الرقم غير متاح حاليًا."],
      notice: ["ليس خط طوارئ", CLAIMS.emergency.ar],
      faq: [["هل يعرف المتصل أنه يتحدث مع ذكاء اصطناعي؟", CLAIMS.disclosure.ar], ["على أي مكالمات يرد؟", "على المكالمات التي يحوّلها هاتفك إليه: كل المكالمات، أو الفائتة، أو مكالمات ما بعد الدوام، حسب إعدادك مع شركة الاتصالات."], ["ماذا لو لم يعرف الإجابة؟", "يسجّل اسم المتصل ورقمه وسؤاله، ويحفظ السؤال لتراجعه."]],
    },
    "call-routing": {
      icon: "transfer", name: "تحويل المكالمات", h1: "المكالمة المناسبة إلى الشخص المناسب.",
      lead: "يتعرّف حاجب على المتصل وسبب اتصاله، ثم يحوّل المكالمة إلى فريقك مع تعريف قصير. وإذا تعذّر التحويل، يمكنه تسجيل رسالة للمتابعة.",
      flow: ["متصل يحتاج إلى شخص", "يعرّف فريقك بالمتصل وسبب اتصاله قبل الوصل", "مكالمة موصولة، أو رسالة إذا لم يُجب أحد"],
      uses: [["طلبات الخدمة العاجلة", "تسرّب ماء أو طلب في اليوم نفسه يُحوَّل إلى الموظف المناوب الذي حددته."], ["المبيعات والطلبات", "تُحوَّل طلبات العملاء الجدد إلى الموظف المسؤول مع التفاصيل جاهزة."], ["العملاء الحاليون", "من يطلب شخصًا بالاسم يُحوَّل إليه، أو يترك له رسالة."]],
      controlT: "أنت تحدد وجهة المكالمات",
      control: ["حدّد من يستقبل التحويل ومتى.", "يسمع فريقك من المتصل وسبب اتصاله قبل وصل المكالمة.", "إذا لم يُجب الموظف على المكالمة، يخبر حاجب المتصل ويمكنه تسجيل رسالة.", "يتبع التحويل أوقات التوفر التي تحددها."],
      notice: ["التحويل يحتاج إلى من يرد", "إذا لم يرد أحد، يمكن لحاجب تسجيل رسالة وتنبيه فريقك."],
      faq: [["هل تحويل المكالمات في كل الخطط؟", "نعم، تحويل المكالمات مشمول في كل الخطط."], ["هل أستطيع الاستماع للمكالمة أو تولّي الرد عليها؟", "نعم، من لوحة التحكم تستمع لمكالمة مباشرة أو تتولى الرد عليها."], ["هل يتعامل مع الطوارئ؟", CLAIMS.emergency.ar]],
    },
    appointments: {
      icon: "cal", name: "المواعيد", h1: "احجز المواعيد دون مقاطعة عملك.",
      lead: "اربط تقويم جوجل أو أوتلوك ليحجز حاجب الأوقات المتاحة أثناء المكالمة. وبدون تقويم متصل، يسجّل الطلب ويؤكده فريقك.",
      flow: ["متصل يطلب موعدًا", "يتحقق من الأوقات المتاحة ويحجز، أو يسجّل طلبًا", "موعد مؤكد، أو طلب ينتظر التأكيد"],
      uses: [["الصالونات والحلاقة", "الخدمة واليوم والوقت، تُحجز والمتصل على الخط."], ["المكاتب", "طلبات المواعيد الإدارية لفريقك."], ["المعاينات والزيارات", "زيارات خدمات المنازل ومعاينات العقارات، تصل فريقك كطلبات."]],
      controlT: "تمييز المواعيد المؤكدة من طلبات الحجز",
      control: ["المؤكد يعني أنه في تقويمك، والطلب يعني أن فريقك سيؤكده.", "يتحقق حاجب من ساعات العمل والأوقات المتاحة في تقويمك قبل عرض أي موعد.", "يُضاف اسم المتصل ورقمه إلى الموعد.", "تصل طلبات التعديل والإلغاء إلى فريقك كرسائل."],
      notice: ["الحجز يحتاج إلى تقويم متصل", "يدعم تقويم جوجل وأوتلوك. حافظ على تحديث تقويمك وساعات عملك ليعرض حاجب الأوقات الصحيحة. وبدون تقويم متصل، تصبح مكالمات الحجز طلبات."],
      faq: [["ما التقويمات المدعومة؟", "تقويم جوجل وأوتلوك."], ["هل يلغي المواعيد أو يغيّرها؟", "يسجّل التغيير كرسالة لفريقك."], ["هل يرسل للمتصل رسالة نصية؟", "لا. الرسائل النصية للمتصلين غير متاحة حاليًا."]],
    },
    messages: {
      icon: "note", name: "الرسائل والملخصات", h1: "اعرف من اتصل وما يحتاج إلى متابعة.",
      lead: "بعد كل مكالمة يصلك ملخص قصير: من اتصل، وماذا يحتاج، وما الخطوة التالية. تُعلَّم المكالمات ذات الأولوية لتنبيه فريقك، ويمكنك قراءة النص الكامل عند تفعيل التفريغ.",
      flow: ["تنتهي المكالمة", "يكتب ملخصًا ويحدد ما يحتاج إلى متابعة", "بريد إلكتروني، وقائمة واضحة في لوحة التحكم"],
      uses: [["معاودة الاتصال", "قائمة بمن ينتظر ردك، مع الرقم والسبب."], ["المكالمات ذات الأولوية والعملاء غير الراضين", "تظهر في الأعلى مع تنبيه بالبريد."], ["تقارير يومية وأسبوعية", "بريد واحد بما حدث بدل المتابعة طوال اليوم."]],
      controlT: "ملخصات واضحة ومتابعة منظّمة",
      control: ["علّم الرسائل كمنجزة أو بانتظار المتابعة.", "اختر من يستقبل البريد والتنبيهات في فريقك.", "لا يُسجَّل صوت المكالمة، وتُحفظ النصوص عند تفعيل التفريغ.", "يمكن إرسال الملخصات إلى HubSpot أو GoHighLevel أو Zapier أو Make."],
      faq: [["هل يصلني بريد لكل مكالمة؟", "نعم افتراضيًا، ويمكنك اختيار من يستلمه."], ["هل أستطيع قراءة المكالمة كاملة؟", "نعم، النص في لوحة التحكم عند تفعيل التفريغ."], ["كيف تصلني التنبيهات؟", "عبر البريد الإلكتروني. التنبيهات النصية غير متاحة حاليًا."]],
    },
    knowledge: {
      icon: "book", name: "الإجابات المعتمدة", h1: "زوّد حاجب بالمعلومات التي يحتاجها عملاؤك.",
      lead: "يجيب حاجب من معلومات نشاطك التي تراجعها وتعتمدها. أضف الإجابات بنفسك، أو دعه يقرأ موقعك ويقترح بعضها. وتُحفظ الأسئلة التي لم يجب عنها لتراجعها.",
      flow: ["يسأل المتصل سؤالًا", "يجيب من معلوماتك المعتمدة", "إجابة، أو سؤال محفوظ لتراجعه"],
      uses: [["ساعات العمل والموقع", "ساعات العمل والعطل والمواقف والاتجاهات."], ["الخدمات والأسعار", "ما تقدمه والأسعار التي تختار مشاركتها."], ["السياسات", "الاسترجاع والعربون ومناطق التوصيل وما ينبغي إحضاره."]],
      controlT: "تراجع معلومات نشاطك وتعتمدها قبل استخدامها",
      control: ["قراءة الموقع تقترح إجابات، وأنت توافق على كل واحدة أو تعدّلها أو ترفضها.", "لا تُستخدم في المكالمات إلا الإجابات المعتمدة.", "تُحفظ أسئلة المتصلين دون أسمائهم أو أرقامهم لتضيف إجاباتها.", "حدّث أي إجابة متى شئت، وتستخدم المكالمات اللاحقة النسخة الجديدة."],
      notice: ["قد يخطئ الذكاء الاصطناعي", "يستخدم حاجب معلوماتك المعتمدة ويحفظ الأسئلة التي لا يعرفها، لكن التعرف على الكلام قد يخطئ. راجع الرسائل المهمة، واجعل الإجابات قصيرة وواضحة."],
      faq: [["ماذا تفعل قراءة الموقع؟", CLAIMS.website.ar], ["كم إجابة أضيف؟", "ابدأ بالأسئلة التي يسألها عملاؤك أكثر. الإجابات القصيرة الواضحة أفضل."], ["هل أحدّث الإجابات عبر Claude؟", "نعم. بعد ربط Claude تضيف الإجابات وتعدّلها بالمحادثة."]],
    },
  },
};

function Visual({ slug, locale }: { slug: FeatureSlug; locale: Locale }) {
  const s = W[locale].sample;
  const ar = locale === "ar";
  if (slug === "knowledge") return <KnowledgeSample sample={s} rows={ar ? [{ q: "ما مواعيد العمل يوم الجمعة؟", a: "من ٢ ظهرًا إلى ١٠ مساءً.", state: "approved", label: "معتمدة" }, { q: "هل تقبلون الحجز للمجموعات؟", a: "اقتراح من موقعك، ينتظر موافقتك.", state: "review", label: "تحتاج مراجعة" }] : [{ q: "What are your Friday hours?", a: "2 PM to 10 PM.", state: "approved", label: "Approved" }, { q: "Do you take group bookings?", a: "Suggested from your website, waiting for your OK.", state: "review", label: "Needs review" }]} />;
  if (slug === "appointments") return <CalendarSample sample={s} day={ar ? "السبت" : "Saturday"} slots={["10:00", "10:30", "11:00", "1:30"]} chosen={2} booked={ar ? ["محجوز", "لينا م.، قص شعر، ١١:٠٠ ص"] : ["Booked", "Lena M., haircut, 11:00 AM"]} request={ar ? ["طلب", "خالد ع.، يريد موعدًا بعد العصر"] : ["Request", "Khalid A., wants a late afternoon slot"]} />;
  if (slug === "call-routing") return <RouteDiagram steps={ar ? [{ icon: "phone", title: "يتصل عميل", note: "تسرّب ماء، يريد فنيًا اليوم" }, { icon: "mic", title: "حاجب يسأل", note: "الاسم والعنوان ومدى الاستعجال" }, { icon: "transfer", title: "يحوّل للمناوب", note: "«سام على الخط، تسرّب سخان، عاجل»" }] : [{ icon: "phone", title: "A customer calls", note: "Leak, wants someone today" }, { icon: "mic", title: "Hajib asks", note: "Name, address, how urgent" }, { icon: "transfer", title: "Transfers to the on-call tech", note: "\"Sam is on the line, water heater leak, urgent\"" }]} fallback={ar ? { title: "لم يرد المناوب", note: "يأخذ رسالة عاجلة ويرسل تنبيهًا" } : { title: "On-call tech does not answer", note: "Takes an urgent message and sends an alert" }} />;
  if (slug === "messages") return <MessagesSample sample={s} head={ar ? "بانتظار المتابعة" : "Waiting for follow-up"} rows={ar ? [{ name: "سام ر.", what: "تسرّب سخان، يريد فنيًا اليوم", outcome: "attention", label: "عاجل", time: "9:12 AM" }, { name: "ليلى ح.", what: "ضيافة لأربعين شخصًا يوم السبت", outcome: "message", label: "رسالة لك", time: "10:40 AM" }, { name: "جون د.", what: "سأل عن مواعيد الأحد", outcome: "answered", label: "تمت الإجابة", time: "11:05 AM" }] : [{ name: "Sam R.", what: "Water heater leak, wants someone today", outcome: "attention", label: "Urgent", time: "9:12 AM" }, { name: "Layla H.", what: "Catering for 40 on Saturday", outcome: "message", label: "Message for you", time: "10:40 AM" }, { name: "John D.", what: "Asked about Sunday hours", outcome: "answered", label: "Answered", time: "11:05 AM" }]} />;
  return <div className="rounded-[22px] bg-ink p-3"><DashboardSample locale={locale} rows={ar ? [{ time: "8:40 PM", name: "متصل بعد الدوام", what: "هل تفتحون غدًا؟", outcome: "answered", label: "تمت الإجابة" }, { time: "7:55 PM", name: "مايا ك.", what: "تريد كعكة لحفلة", outcome: "message", label: "رسالة لك" }] : [{ time: "8:40 PM", name: "After-hours caller", what: "Are you open tomorrow?", outcome: "answered", label: "Answered" }, { time: "7:55 PM", name: "Maya K.", what: "Wants a party cake", outcome: "message", label: "Message for you" }]} recap={ar ? { name: "مايا ك.", phone: "(317) 555-0177", summary: "تريد كعكة عيد ميلاد لعشرين شخصًا يوم السبت القادم.", facts: [["الوقت", "بعد الدوام"], ["الاتصال", "صباح الغد"]], outcome: "message", label: "تم أخذ الرسالة", next: "اتصل بمايا صباحًا." } : { name: "Maya K.", phone: "(317) 555-0177", summary: "Wants a birthday cake for 20 people next Saturday.", facts: [["When", "After hours"], ["Callback", "Tomorrow morning"]], outcome: "message", label: "Message captured", next: "Call Maya in the morning." }} /></div>;
}

const SHOT: Partial<Record<FeatureSlug, (l: Locale) => string>> = {
  "call-answering": () => "/home/app-calls.webp",
  knowledge: () => "/home/app-knowledge.webp",
  messages: (l) => (l === "ar" ? "/home/app-messages_ar.webp" : "/home/app-messages.webp"),
};

export function FeaturePage({ locale, slug }: { locale: Locale; slug: FeatureSlug }) {
  const w = W[locale];
  const f = FEAT[locale][slug];
  const L = (p: string) => localePath(locale, p);
  const signup = locale === "ar" ? "/ar/signup" : "/signup";
  const related = FEATURE_SLUGS.filter((s) => s !== slug).slice(0, 3);
  return (
    <SiteShell locale={locale} path={`/features/${slug}`}>
      <section className="bg-canvas pb-14 pt-10 sm:pb-20 sm:pt-14">
        <Container>
          <Crumbs items={[[w.product, L("/features")], [f.name]]} />
          <div className="mt-6 grid items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-teal-300"><Icon name={f.icon} className="h-6 w-6" /></span>
              <h1 className={`mt-5 text-balance ${h1Big(locale)}`}>{f.h1}</h1>
              <p className="mt-5 max-w-[56ch] text-[18px] leading-[1.6] text-slate sm:text-[19px]">{f.lead}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <LinkButton href={signup} variant="ink" size="lg">{w.start}</LinkButton>
                <LinkButton href={L("/demo")} variant="outline" size="lg" icon="play">{w.hear}</LinkButton>
              </div>
              <p className="mt-4 flex items-center gap-2 text-[15px] text-slate"><Icon name="check" className="h-4 w-4 text-teal-700" />{CLAIMS.trial[locale]}</p>
            </div>
            {SHOT[slug] ? <Shot src={SHOT[slug]!(locale)} alt={f.name} locale={locale} priority /> : <Visual slug={slug} locale={locale} />}
          </div>
        </Container>
      </section>
      <section className="bg-ink py-10 text-white">
        <Container>
          <ol className="grid gap-4 md:grid-cols-3">
            {[w.when, w.hajib, w.you].map((h, i) => (
              <li key={h} className="flex gap-3">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-teal-500 text-[15px] font-bold text-ink">{i + 1}</span>
                <div><p className="text-[14px] font-semibold text-[#8FA5A2]">{h}</p><p className="text-[17px] font-medium">{f.flow[i]}</p></div>
              </li>
            ))}
          </ol>
        </Container>
      </section>
      <section className="bg-canvas py-16 sm:py-24">
        <Container>
          <h2 className={h2Big(locale)}>{w.usesT}</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {f.uses.map(([t, b], i) => <div key={t} className="rounded-3xl bg-white p-6 shadow-[0_1px_0_rgba(10,26,31,0.06),0_12px_32px_-18px_rgba(10,26,31,0.25)]"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-mint text-[15px] font-bold text-mint-ink">{i + 1}</span><p className="mt-4 text-[19px] font-semibold">{t}</p><p className="mt-2 text-[16px] leading-[1.55] text-slate">{b}</p></div>)}
          </div>
          {SHOT[slug] ? <div className="mx-auto mt-12 max-w-[760px]"><Visual slug={slug} locale={locale} /></div> : null}
        </Container>
      </section>
      <Section tone="white">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <SectionIntro locale={locale} title={f.controlT} />
            <ul className="mt-6 space-y-3">{f.control.map((x) => <li key={x} className="flex gap-2 text-[16px] leading-[1.55]"><Icon name="check" className="mt-1 h-4 w-4 text-teal-700" />{x}</li>)}</ul>
          </div>
          <div className="space-y-4">
            {f.notice ? <TrustNotice title={f.notice[0]}>{f.notice[1]}</TrustNotice> : null}
            <FAQ items={f.faq} locale={locale} />
          </div>
        </div>
      </Section>
      <Section tone="canvas">
        <p className="text-[15px] font-semibold text-slate">{w.related}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {related.map((r) => (
            <Link key={r} href={L(`/features/${r}`)} className={`flex items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:border-ink/40 ${focus}`}>
              <span className="text-teal-800"><Icon name={FEAT[locale][r].icon} /></span>
              <span className="text-[16px] font-semibold">{FEAT[locale][r].name}</span>
            </Link>
          ))}
        </div>
      </Section>
      <SiteEnd locale={locale} />
    </SiteShell>
  );
}

// /features: all features grouped by job.
const IDX = {
  en: { h1: "Answer calls, take action, and keep your team informed.", lead: "All plans include the same receptionist features.", groups: [["Answer", ["call-answering", "knowledge"], ["voices"]], ["Handle requests", ["call-routing", "appointments"], []], ["Follow up", ["messages"], ["integrations"]]], extra: { voices: ["globe", "Voices and languages", "18 voices. English and Arabic in the same call."], integrations: ["plug", "Integrations", "Calendars, CRMs, Zapier, Make, Claude and a REST API."] }, notT: "Not currently available", not: "Text messages to callers, audio recordings, number porting and HIPAA compliance." },
  ar: { h1: "يرد حاجب على المكالمات ويتولى الطلبات ويسهّل المتابعة.", lead: "تشمل كل الخطط ميزات موظف الاستقبال نفسها.", groups: [["الرد على المكالمات", ["call-answering", "knowledge"], ["voices"]], ["تنفيذ الطلبات", ["call-routing", "appointments"], []], ["متابعة المكالمات", ["messages"], ["integrations"]]], extra: { voices: ["globe", "الأصوات واللغات", "١٨ صوتًا، والعربية والإنجليزية في المكالمة نفسها."], integrations: ["plug", "الربط مع أدواتك", "التقويمات وأنظمة إدارة علاقات العملاء وZapier وMake وClaude وواجهة REST."] }, notT: "غير متاح حاليًا", not: "الرسائل النصية للمتصلين، وتسجيلات صوت المكالمات، ونقل الأرقام، والتوافق مع HIPAA." },
};

export function FeaturesIndex({ locale }: { locale: Locale }) {
  const c = IDX[locale];
  const L = (p: string) => localePath(locale, p);
  const ar = locale === "ar";
  type Card = { href: string; icon: IconName; name: string; note: string; group: string };
  const cards: Card[] = [];
  c.groups.forEach(([g, feats, extras]) => {
    (feats as FeatureSlug[]).forEach((s) => cards.push({ href: L(`/features/${s}`), icon: FEAT[locale][s].icon, name: FEAT[locale][s].name, note: FEAT[locale][s].lead, group: g as string }));
    (extras as Array<"voices" | "integrations">).forEach((e) => { const [icon, name, note] = c.extra[e]; cards.push({ href: L(`/${e}`), icon: icon as IconName, name, note, group: g as string }); });
  });
  cards.push({ href: L("/demo"), icon: "play", name: ar ? "جرّب مكالمة مباشرة" : "Live demo", note: ar ? "كلّم نشاطًا تجريبيًا من متصفحك، بدون تسجيل." : "Talk to a sample business from your browser. No sign-up.", group: ar ? "جرّبه" : "Try it" });
  return (
    <SiteShell locale={locale} path="/features">
      <PageHero locale={locale} title={c.h1} lead={c.lead} art={<Shot src="/home/app-results.webp" alt={ar ? "نتائج حاجب" : "Hajib results screen"} locale={locale} priority />} />
      <HomeBento locale={locale} h2={h2Big(locale)} />
      <section className="bg-white py-16 sm:py-24">
        <Container>
          <h2 className={h2Big(locale)}>{ar ? "كل ميزة بالتفصيل." : "Every feature, in detail."}</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((k) => (
              <Link key={k.href} href={k.href} className={`group flex flex-col rounded-3xl border border-line bg-canvas p-6 transition-colors hover:border-ink hover:bg-white ${focus}`}>
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-teal-300"><Icon name={k.icon} className="h-6 w-6" /></span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[12px] font-medium text-slate">{k.group}</span>
                </div>
                <p className="mt-5 text-[19px] font-semibold">{k.name}</p>
                <p className="mt-2 flex-1 text-[15px] leading-[1.55] text-slate">{k.note}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-[15px] font-semibold text-teal-700">{ar ? "اعرف المزيد" : "Learn more"}<Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" /></span>
              </Link>
            ))}
          </div>
          <div className="mt-10"><TrustNotice title={c.notT}>{c.not}</TrustNotice></div>
        </Container>
      </section>
      <SiteEnd locale={locale} />
    </SiteShell>
  );
}

export const featureMeta = (locale: Locale, slug: FeatureSlug) => ({ title: FEAT[locale][slug].name, description: FEAT[locale][slug].lead });
