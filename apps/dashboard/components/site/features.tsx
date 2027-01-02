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
  en: { product: "Product", when: "When", hajib: "Hajib", you: "Your team gets", usesT: "Where it helps", controlT: "You stay in control", faqT: "Questions", related: "Related features", start: "Start free trial", hear: "Hear a sample", sample: "Sample", plans: "Included on every plan, from $19 a month.", seePlans: "See plans" },
  ar: { product: "المنتج", when: "حين", hajib: "حاجب", you: "يصل فريقك", usesT: "أين يفيد", controlT: "تبقى أنت المتحكم", faqT: "أسئلة", related: "ميزات مرتبطة", start: "ابدأ التجربة المجانية", hear: "اسمع مثالًا", sample: "مثال", plans: "مشمولة في كل الخطط، من 19 دولارًا شهريًا.", seePlans: "اطّلع على الخطط" },
};

const FEAT: Record<Locale, Record<FeatureSlug, F>> = {
  en: {
    "call-answering": {
      icon: "phone", name: "Call answering", h1: "Keep your business phone covered.",
      lead: "Hajib picks up the calls your line forwards to it, says it is an AI, answers from what you approved, and takes a message for anything else.",
      flow: ["A customer calls while you are busy", "Greets them, answers from your approved answers", "An answer given, or a clear message"],
      uses: [["After hours", "Forward calls when you close, so evenings and weekends still get an answer."], ["When you are busy", "Forward only the calls you don't pick up, so Hajib is your backup."], ["All day", "Forward every call and let Hajib transfer the ones your team should take."]],
      controlT: "Forwarding is yours to turn on and off",
      control: ["You get a local Hajib number and forward your current line to it.", "Test it from your browser first. Testing changes nothing on your phone line.", "Stop forwarding anytime and your phone works as before.", "Number porting is not offered."],
      notice: ["Not an emergency line", CLAIMS.emergency.en],
      faq: [["Will callers know it is an AI?", CLAIMS.disclosure.en], ["Which calls does it answer?", "Only the calls your phone forwards to it: all calls, missed calls or after hours, as you set it up with your carrier."], ["What if it doesn't know the answer?", "It takes the caller's name, number and question, and saves the question so you can add an answer."]],
    },
    "call-routing": {
      icon: "transfer", name: "Call routing", h1: "Send the right calls to the right person.",
      lead: "Hajib finds out who is calling and why, then transfers to your team with a short intro. If nobody picks up, it takes a message instead.",
      flow: ["A caller needs a person", "Transfers with who is calling and why", "A connected call, or a message if no one answers"],
      uses: [["Urgent jobs", "A leaking pipe or a same-day request goes straight to the person on call."], ["Sales and orders", "New business goes to whoever handles it, with the details already gathered."], ["Existing customers", "Callers asking for someone by name get transferred, or leave a note for them."]],
      controlT: "You decide where calls go",
      control: ["Set who can receive transfers and when.", "The transfer is announced to your team before the caller is connected.", "If the transfer is not answered, Hajib tells the caller and takes a message.", "Only people marked as available right now get transfers."],
      notice: ["Transfers depend on someone answering", "Hajib cannot guarantee a person picks up. A missed transfer always becomes a message so nothing is lost."],
      faq: [["Is transfer on every plan?", "Yes. Warm transfer is included on every plan."], ["Can I listen in or take over?", "Yes. From your dashboard you can listen to a live call or take it over."], ["Does it handle emergencies?", CLAIMS.emergency.en]],
    },
    appointments: {
      icon: "cal", name: "Appointments", h1: "Turn appointment calls into a clear next step.",
      lead: "Connect Google Calendar or Microsoft Outlook and Hajib books open times during the call. Without a calendar, it takes the request and your team confirms.",
      flow: ["A caller asks for a time", "Checks open times and books, or takes the request", "A booked appointment, or a request to confirm"],
      uses: [["Salons and barbers", "Service, preferred day and time, booked while the caller is on the line."], ["Clinics and offices", "Administrative appointment requests, no medical questions."], ["Estimates and visits", "Home service visits and property showings as requests for your team."]],
      controlT: "Booked and requested look different",
      control: ["Booked means it is in your calendar. Requested means your team still has to confirm.", "Hajib only offers times inside your business hours and open calendar slots.", "The caller's name and number are added to the appointment.", "Changes and cancellations are passed to your team as messages."],
      notice: ["Needs a connected calendar to book", "Google Calendar and Microsoft Outlook are supported. Without one, every booking call becomes a request. Double bookings depend on your calendar being up to date."],
      faq: [["Which calendars are supported?", "Google Calendar and Microsoft Outlook."], ["Can it cancel or move appointments?", "It takes the change as a message for your team to handle."], ["Does it send the caller a text?", "Not today. Texting is not available."]],
    },
    messages: {
      icon: "note", name: "Messages and summaries", h1: "Finish the day knowing who needs you.",
      lead: "After every call you get a short note: who called, what they needed and what happens next. Urgent calls are flagged. The full transcript is there if you want it.",
      flow: ["A call ends", "Writes a short summary and marks what needs action", "An email, and a clear list in your dashboard"],
      uses: [["Callbacks", "A list of people waiting for you, with their number and reason."], ["Urgent and upset callers", "Flagged so they go to the top and you get an alert."], ["Daily and weekly digests", "One email with what happened, instead of checking all day."]],
      controlT: "Notes, not noise",
      control: ["Mark each message done, or leave it waiting.", "Choose who on your team gets emails and alerts.", "Transcripts are kept in your dashboard. Call audio is not recorded.", "Notes can go to HubSpot, GoHighLevel, Zapier or Make."],
      faq: [["Do I get an email for every call?", "Yes, by default. You can change who gets them."], ["Can I read the whole call?", "Yes, the transcript is in your dashboard when transcription is on."], ["Does it text me?", "Not today. Alerts come by email."]],
    },
    knowledge: {
      icon: "book", name: "Approved answers", h1: "Your business answers, in your words.",
      lead: "Hajib answers only from information you approve. Add your answers, or let it read your website and suggest some. Questions it cannot answer come back to you.",
      flow: ["A caller asks a question", "Answers from your approved answers only", "A correct answer, or a new question saved for you"],
      uses: [["Hours and location", "Opening times, holidays, parking, directions."], ["Services and prices", "What you offer and prices you choose to share."], ["Policies", "Returns, deposits, delivery areas, what to bring."]],
      controlT: "Nothing is said without your OK",
      control: ["Website reading suggests answers. You approve, edit or reject each one.", "Unapproved answers are never used on calls.", "New questions callers ask are saved, without their name or number, so you can answer them.", "Change an answer and the next call uses it."],
      notice: ["It can still make mistakes", "Hajib sticks to approved answers, but speech recognition can mishear. Review your notes, and keep answers short and clear."],
      faq: [["What does website reading do?", CLAIMS.website.en], ["How many answers can I add?", "As many as you need. Short, clear answers work best."], ["Can I update answers by chat?", "Yes. With Claude connected through MCP you can add and edit answers by chat."]],
    },
  },
  ar: {
    "call-answering": {
      icon: "phone", name: "الرد على المكالمات", h1: "هاتف عملك مُجاب دائمًا.",
      lead: "يرد حاجب على المكالمات التي يحوّلها خطك إليه، ويقول إنه مساعد ذكي، ويجيب مما اعتمدته، ويأخذ رسالة في أي شيء آخر.",
      flow: ["يتصل عميل وأنت مشغول", "يرحب به ويجيب من إجاباتك المعتمدة", "إجابة، أو رسالة واضحة"],
      uses: [["بعد الدوام", "حوّل المكالمات عند الإغلاق، فتُجاب المساء وعطلة الأسبوع."], ["حين تكون مشغولًا", "حوّل المكالمات التي لا ترد عليها فقط، فيكون حاجب احتياطك."], ["طوال اليوم", "حوّل كل المكالمات، ودع حاجب يحوّل لفريقك ما يحتاجه."]],
      controlT: "تشغيل التحويل وإيقافه بيدك",
      control: ["تحصل على رقم محلي من حاجب وتحوّل خطك الحالي إليه.", "جرّبه من متصفحك أولًا. التجربة لا تغيّر شيئًا في خط هاتفك.", "أوقف التحويل متى شئت فيعود هاتفك كما كان.", "نقل الرقم غير متاح."],
      notice: ["ليس خط طوارئ", CLAIMS.emergency.ar],
      faq: [["هل يعرف المتصل أنه مساعد ذكي؟", CLAIMS.disclosure.ar], ["على أي مكالمات يرد؟", "على المكالمات التي يحوّلها هاتفك إليه فقط: كلها، أو الفائتة، أو بعد الدوام، حسب إعدادك مع شركة الاتصالات."], ["ماذا لو لم يعرف الإجابة؟", "يأخذ اسم المتصل ورقمه وسؤاله، ويحفظ السؤال لتضيف له إجابة."]],
    },
    "call-routing": {
      icon: "transfer", name: "تحويل المكالمات", h1: "المكالمة المناسبة إلى الشخص المناسب.",
      lead: "يعرف حاجب من المتصل ولماذا، ثم يحوّله إلى فريقك مع تعريف قصير. وإن لم يرد أحد يأخذ رسالة.",
      flow: ["متصل يحتاج شخصًا", "يحوّل مع تعريف: من المتصل ولماذا", "مكالمة موصولة، أو رسالة إن لم يرد أحد"],
      uses: [["الأعمال العاجلة", "تسرّب ماء أو طلب في اليوم نفسه يذهب مباشرة للمناوب."], ["المبيعات والطلبات", "العمل الجديد يذهب لمسؤوله مع التفاصيل جاهزة."], ["العملاء الحاليون", "من يطلب شخصًا بالاسم يُحوّل إليه، أو يترك له ملاحظة."]],
      controlT: "أنت تحدد وجهة المكالمات",
      control: ["حدّد من يستقبل التحويل ومتى.", "يُعلَن التحويل لفريقك قبل وصل المتصل.", "إن لم يُرد على التحويل، يخبر حاجب المتصل ويأخذ رسالة.", "يُحوَّل فقط لمن هو متاح الآن."],
      notice: ["التحويل يعتمد على رد أحد", "لا يضمن حاجب أن يرد شخص. التحويل الفائت يصبح رسالة دائمًا فلا يضيع شيء."],
      faq: [["هل التحويل في كل الخطط؟", "نعم، التحويل مع التعريف مشمول في كل الخطط."], ["هل أستطيع الاستماع أو استلام المكالمة؟", "نعم، من لوحة التحكم تستمع لمكالمة مباشرة أو تستلمها."], ["هل يتعامل مع الطوارئ؟", CLAIMS.emergency.ar]],
    },
    appointments: {
      icon: "cal", name: "المواعيد", h1: "حوّل مكالمات المواعيد إلى خطوة واضحة.",
      lead: "اربط تقويم جوجل أو أوتلوك ليحجز حاجب الأوقات المتاحة أثناء المكالمة. وبدون تقويم يأخذ الطلب ويؤكده فريقك.",
      flow: ["متصل يطلب موعدًا", "يتحقق من الأوقات ويحجز، أو يأخذ الطلب", "موعد محجوز، أو طلب للتأكيد"],
      uses: [["الصالونات والحلاقة", "الخدمة واليوم والوقت، محجوزة والمتصل على الخط."], ["العيادات والمكاتب", "طلبات مواعيد إدارية، بدون أسئلة طبية."], ["المعاينات والزيارات", "زيارات خدمات المنازل ومعاينة العقارات كطلبات لفريقك."]],
      controlT: "المحجوز يختلف عن المطلوب",
      control: ["محجوز يعني أنه في تقويمك. مطلوب يعني أن فريقك سيؤكده.", "لا يعرض حاجب إلا أوقاتًا ضمن مواعيد عملك وفراغات تقويمك.", "يُضاف اسم المتصل ورقمه إلى الموعد.", "التعديل والإلغاء يصلان فريقك كرسائل."],
      notice: ["يحتاج تقويمًا مربوطًا ليحجز", "يدعم تقويم جوجل وأوتلوك. وبدونهما تصبح كل مكالمة حجز طلبًا. منع التكرار يعتمد على تحديث تقويمك."],
      faq: [["ما التقويمات المدعومة؟", "تقويم جوجل وأوتلوك."], ["هل يلغي المواعيد أو يغيّرها؟", "يأخذ التغيير كرسالة لفريقك."], ["هل يرسل للمتصل رسالة نصية؟", "ليس حاليًا. الرسائل النصية غير متاحة."]],
    },
    messages: {
      icon: "note", name: "الرسائل والملخصات", h1: "أنهِ يومك وأنت تعرف من يحتاجك.",
      lead: "بعد كل مكالمة تصلك ملاحظة قصيرة: من اتصل، وماذا يحتاج، وما الخطوة التالية. المكالمات العاجلة مميزة، والنص الكامل موجود إن أردته.",
      flow: ["تنتهي المكالمة", "يكتب ملخصًا قصيرًا ويحدد ما يحتاج متابعة", "بريد، وقائمة واضحة في لوحة التحكم"],
      uses: [["معاودة الاتصال", "قائمة بمن ينتظرك، مع الرقم والسبب."], ["المتصلون العاجلون أو المنزعجون", "مميزون في الأعلى مع تنبيه لك."], ["ملخص يومي وأسبوعي", "بريد واحد بما حدث بدل المتابعة طوال اليوم."]],
      controlT: "ملاحظات، لا ضجيج",
      control: ["علّم كل رسالة منتهية أو اتركها منتظرة.", "اختر من يستقبل البريد والتنبيهات في فريقك.", "النصوص محفوظة في لوحة التحكم، وصوت المكالمة لا يُسجَّل.", "يمكن إرسال الملاحظات إلى HubSpot أو GoHighLevel أو Zapier أو Make."],
      faq: [["هل يصلني بريد لكل مكالمة؟", "نعم افتراضيًا، ويمكنك تغيير من يستلمه."], ["هل أقرأ المكالمة كاملة؟", "نعم، النص في لوحة التحكم حين يكون النسخ مفعّلًا."], ["هل يرسل لي رسائل نصية؟", "ليس حاليًا. التنبيهات بالبريد."]],
    },
    knowledge: {
      icon: "book", name: "الإجابات المعتمدة", h1: "إجابات عملك، بكلماتك.",
      lead: "يجيب حاجب فقط من المعلومات التي تعتمدها. أضف إجاباتك، أو دعه يقرأ موقعك ويقترح بعضها. والأسئلة التي لا يعرفها تعود إليك.",
      flow: ["يسأل المتصل سؤالًا", "يجيب من إجاباتك المعتمدة فقط", "إجابة صحيحة، أو سؤال جديد محفوظ لك"],
      uses: [["المواعيد والموقع", "أوقات الفتح والعطل والمواقف والاتجاهات."], ["الخدمات والأسعار", "ما تقدمه والأسعار التي تختار مشاركتها."], ["السياسات", "الاسترجاع والعربون ومناطق التوصيل وما يُحضَر."]],
      controlT: "لا يُقال شيء بدون موافقتك",
      control: ["قراءة الموقع تقترح إجابات، وأنت توافق أو تعدّل أو ترفض كل واحدة.", "الإجابات غير المعتمدة لا تُستخدم في المكالمات أبدًا.", "الأسئلة الجديدة تُحفظ بدون اسم المتصل أو رقمه لتجيب عنها.", "عدّل إجابة فتستخدمها المكالمة التالية."],
      notice: ["قد يخطئ أحيانًا", "يلتزم حاجب بالإجابات المعتمدة، لكن التعرف على الكلام قد يخطئ. راجع ملاحظاتك، واجعل الإجابات قصيرة وواضحة."],
      faq: [["ماذا تفعل قراءة الموقع؟", CLAIMS.website.ar], ["كم إجابة أستطيع إضافتها؟", "قدر ما تحتاج. الإجابات القصيرة الواضحة أفضل."], ["هل أعدّل الإجابات بالمحادثة؟", "نعم، بعد ربط Claude عبر MCP تضيف الإجابات وتعدّلها بالمحادثة."]],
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
  return <div className="rounded-[22px] bg-ink p-3"><DashboardSample locale={locale} rows={ar ? [{ time: "8:40 PM", name: "متصل بعد الدوام", what: "هل تفتحون غدًا؟", outcome: "answered", label: "تمت الإجابة" }, { time: "7:55 PM", name: "مايا ك.", what: "تريد عرض سعر", outcome: "message", label: "رسالة لك" }] : [{ time: "8:40 PM", name: "After-hours caller", what: "Are you open tomorrow?", outcome: "answered", label: "Answered" }, { time: "7:55 PM", name: "Maya K.", what: "Wants a quote", outcome: "message", label: "Message for you" }]} recap={ar ? { name: "مايا ك.", phone: "(317) 555-0177", summary: "تريد عرض سعر لتنظيف مكتب صغير الأسبوع القادم.", facts: [["الوقت", "بعد الدوام"], ["الاتصال", "صباح الغد"]], outcome: "message", label: "تم أخذ الرسالة", next: "اتصل بمايا صباحًا." } : { name: "Maya K.", phone: "(317) 555-0177", summary: "Wants a quote to clean a small office next week.", facts: [["When", "After hours"], ["Callback", "Tomorrow morning"]], outcome: "message", label: "Message captured", next: "Call Maya in the morning." }} /></div>;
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
  en: { h1: "A receptionist that does useful work, not just answers.", lead: "Everything Hajib does is on every plan. Grouped by what happens on a call.", groups: [["Answer", ["call-answering", "knowledge"], ["voices"]], ["Act", ["call-routing", "appointments"], []], ["Follow up", ["messages"], ["integrations"]]], extra: { voices: ["globe", "Voices and languages", "18 voices. English and Arabic in the same call."], integrations: ["plug", "Integrations", "Calendars, CRMs, Zapier, Make, Claude and a REST API."] }, notT: "Not available today", not: "Texting callers, call recording, number porting and HIPAA compliance are not offered. We don't list them as coming soon." },
  ar: { h1: "موظف استقبال ينجز عملًا مفيدًا، لا يرد فقط.", lead: "كل ما يفعله حاجب موجود في كل الخطط، مرتب حسب ما يحدث في المكالمة.", groups: [["يرد", ["call-answering", "knowledge"], ["voices"]], ["ينجز", ["call-routing", "appointments"], []], ["يتابع", ["messages"], ["integrations"]]], extra: { voices: ["globe", "الأصوات واللغات", "١٨ صوتًا، والعربية والإنجليزية في المكالمة نفسها."], integrations: ["plug", "الربط مع أدواتك", "التقويمات وأنظمة العملاء وZapier وMake وClaude وواجهة REST."] }, notT: "غير متاح حاليًا", not: "الرسائل النصية للمتصلين، وتسجيل المكالمات، ونقل الأرقام، والتوافق مع HIPAA غير متاحة، ولا نعرضها كميزات قادمة." },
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
