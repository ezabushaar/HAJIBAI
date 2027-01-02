// Industry pages (brief 7.5): each sector gets its own headline, three caller jobs with an honest
// result state, one written call, what happens after, exact limits and its own questions.
// Written in English and Arabic side by side. Request vs confirmed is always explicit.
import type { Outcome } from "@/components/site/ui";

export type IndustryPage = {
  h1: string; lead: string; line: string;
  notice?: [string, string];
  jobs: Array<{ ask: string; label: string; outcome: Outcome; note: string }>;
  call: { biz: string; lines: Array<["hajib" | "caller", string]>; title: string; rows: Array<[string, string]>; outcome: Outcome; label: string };
  after: string[];
  limits: string[];
  faq: Array<[string, string]>;
  related: string[];
};

type Both = { en: IndustryPage; ar: IndustryPage };

export const INDUSTRY_PAGES: Record<string, Both> = {
  restaurants: {
    en: {
      h1: "Keep the kitchen moving while Hajib answers.", line: "Order requests, hours and catering questions",
      lead: "Hajib answers in English or Arabic, captures pickup requests from the menu you provide, reads them back, and sends them to your team for confirmation.",
      jobs: [
        { ask: "Two chicken shawarma plates for pickup.", label: "Order request", outcome: "requested", note: "Items from your menu, read back to the caller, sent for your team to confirm." },
        { ask: "Do you cater for 40 people on Saturday?", label: "Message for you", outcome: "message", note: "Date, head count and callback number for your catering person." },
        { ask: "Are you open now? Is the meat halal?", label: "Answered", outcome: "answered", note: "From the answers you approved." },
      ],
      call: { biz: "Bayt Grill", lines: [["hajib", "Thanks for calling Bayt Grill. I'm the AI assistant. How can I help?"], ["caller", "Can I get two chicken shawarma plates for pickup?"], ["hajib", "Two chicken shawarma plates, $14.99 each. Can I have a name for the order?"], ["caller", "Omar."], ["hajib", "Thanks, Omar. I've sent your order request to the team. They'll confirm the pickup time."]], title: "Pickup order request", rows: [["Name", "Omar"], ["Items", "2 chicken shawarma plates"], ["Status", "Waiting for your team to confirm"]], outcome: "requested", label: "Order request" },
      after: ["The order lands in your dashboard and email, marked Order.", "Your team confirms the time with the caller.", "Catering and large orders come as messages with a callback number."],
      limits: ["Your team confirms each order. Hajib doesn't send orders to a point of sale or kitchen printer.", "It does not take payment.", "Menu items, prices and allergen or halal details come from the information you approve. Questions it can't answer go to your staff."],
      faq: [["Does it take phone orders?", "Yes, when you turn on phone orders. It offers only items and prices from your approved menu, reads the order back and saves it for your team to confirm."], ["Can it send orders to Square, Clover or Toast?", "No. Orders go to your Hajib dashboard and email."], ["Can it tell callers how long the order takes?", "Only if you add a prep time to your answers. Otherwise your team confirms the time."]],
      related: ["retail", "wholesale", "salons"],
    },
    ar: {
      h1: "واصل خدمة زبائنك، ودع حاجب يرد على الهاتف.", line: "طلبات الطعام وساعات العمل وأسئلة المناسبات",
      lead: "يرد حاجب بالعربية أو الإنجليزية، ويسجّل طلبات الاستلام من القائمة التي تقدمها، ويعيد قراءتها على المتصل، ثم يرسلها إلى فريقك للتأكيد.",
      jobs: [
        { ask: "صحنين شاورما دجاج استلام.", label: "طلب", outcome: "requested", note: "أصناف من قائمتك، تُقرأ على المتصل، وتُرسل ليؤكدها فريقك." },
        { ask: "هل تجهّزون ضيافة لأربعين شخصًا يوم السبت؟", label: "رسالة لك", outcome: "message", note: "التاريخ والعدد ورقم الاتصال لمسؤول المناسبات." },
        { ask: "هل أنتم مفتوحون الآن؟ هل اللحم حلال؟", label: "تمت الإجابة", outcome: "answered", note: "من الإجابات التي اعتمدتها." },
      ],
      call: { biz: "بيت الشواء", lines: [["hajib", "شكرًا لاتصالك ببيت الشواء. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "أبغى صحنين شاورما دجاج استلام."], ["hajib", "صحنان شاورما دجاج، كل صحن 14.99 دولار. باسم من الطلب؟"], ["caller", "عمر."], ["hajib", "شكرًا يا عمر. أرسلت طلبك إلى الفريق، وسيؤكدون وقت الاستلام."]], title: "طلب استلام", rows: [["الاسم", "عمر"], ["الأصناف", "صحنا شاورما دجاج"], ["الحالة", "بانتظار تأكيد الفريق"]], outcome: "requested", label: "طلب" },
      after: ["يصل الطلب إلى لوحة التحكم والبريد بعلامة «طلب».", "يؤكد فريقك الوقت مع المتصل.", "المناسبات والطلبات الكبيرة تصل كرسائل مع رقم للاتصال."],
      limits: ["يستقبل حاجب الطلب ويرسله لفريقك للتأكيد، ولا ينفّذه تلقائيًا ولا يرسله إلى نظام نقاط البيع أو طابعة المطبخ.", "لا يستلم المدفوعات.", "الأصناف والأسعار ومعلومات الحساسية والحلال من المعلومات التي تعتمدها، وما لا يعرفه يُحال إلى موظفيك."],
      faq: [["هل يأخذ الطلبات بالهاتف؟", "نعم حين تفعّل استقبال الطلبات. لا يعرض إلا أصناف قائمتك وأسعارها، ويقرأ الطلب ويحفظه ليؤكده فريقك."], ["هل يرسل الطلبات إلى أنظمة نقاط البيع؟", "لا. تصل الطلبات إلى لوحة حاجب وبريدك."], ["هل يخبر المتصل بمدة التحضير؟", "فقط إن أضفت مدة التحضير إلى إجاباتك، وإلا يؤكدها فريقك."]],
      related: ["retail", "wholesale", "salons"],
    },
  },
  clinics: {
    en: {
      h1: "Give your front desk room to breathe.", line: "Routine office questions and appointment requests",
      lead: "Hajib answers general office questions such as hours, directions and the insurance information you approve, and passes administrative requests to your front desk. It does not give medical advice.",
      notice: ["Not HIPAA compliant", "Hajib is not HIPAA compliant and does not sign a BAA. Do not use it to handle patient health information. Calls can be transcribed and stored. Talk to your compliance adviser before you forward patient calls."],
      jobs: [
        { ask: "Do you take Anthem?", label: "Answered", outcome: "answered", note: "From the insurance list you approved." },
        { ask: "Can I come in Thursday morning?", label: "Booked or request", outcome: "requested", note: "Booked if your Google or Outlook calendar is connected. Otherwise a request for staff." },
        { ask: "Is this rash serious?", label: "Passed to staff", outcome: "message", note: "No medical advice. It offers an appointment or takes a message." },
      ],
      call: { biz: "Northside Family Clinic", lines: [["hajib", "Thanks for calling Northside Family Clinic. I'm the clinic's AI assistant. How can I help?"], ["caller", "Do you take Anthem? And where do I park?"], ["hajib", "Yes, we accept Anthem. Parking is free in the lot behind the building."], ["caller", "Great, thanks."]], title: "Office questions answered", rows: [["Asked", "Insurance and parking"], ["Answer", "From approved office info"], ["Next step", "None needed"]], outcome: "answered", label: "Answered" },
      after: ["Administrative bookings appear in your calendar with the caller's name and number only.", "Requests and messages go to staff to confirm.", "Clinical questions are passed to staff."],
      limits: ["No medical advice, diagnosis or triage.", "Not HIPAA compliant. No BAA.", "Callers should not share health information. Clinical questions go to your staff."],
      faq: [["Does it give medical advice?", "No. It answers only from your approved office information and passes clinical questions to staff."], ["Does it book into our scheduling system?", "It books into Google Calendar or Microsoft Outlook. With another scheduling system, it takes the request for your front desk."], ["Is it HIPAA compliant?", "No. Use it for administrative calls only and check your own requirements first."]],
      related: ["salons", "law-firms", "real-estate"],
    },
    ar: {
      h1: "خفّف ضغط المكالمات الإدارية عن فريق الاستقبال.", line: "الاستفسارات الإدارية المعتادة وطلبات المواعيد",
      lead: "يجيب حاجب عن الاستفسارات الإدارية المعتادة مثل ساعات العمل والاتجاهات ومعلومات التأمين التي تعتمدها، ويحيل الطلبات الإدارية إلى مكتب الاستقبال. ولا يقدم نصائح طبية.",
      notice: ["غير متوافق مع HIPAA", "حاجب غير متوافق مع HIPAA ولا يوقّع اتفاقية BAA. لا تستخدمه للتعامل مع المعلومات الصحية للمرضى. قد تُفرَّغ المكالمات نصيًا وتُحفظ. استشر مسؤول الامتثال لديك قبل تحويل مكالمات المرضى."],
      jobs: [
        { ask: "هل تقبلون تأمين أنثم؟", label: "تمت الإجابة", outcome: "answered", note: "من قائمة التأمين التي اعتمدتها." },
        { ask: "أقدر آجي صباح الخميس؟", label: "محجوز أو طلب", outcome: "requested", note: "يُحجز إن كان تقويم جوجل أو أوتلوك مربوطًا، وإلا يصبح طلبًا للموظفين." },
        { ask: "هل هذا الطفح خطير؟", label: "للموظفين", outcome: "message", note: "بدون نصيحة طبية. يعرض موعدًا أو يأخذ رسالة." },
      ],
      call: { biz: "عيادة نورث سايد", lines: [["hajib", "شكرًا لاتصالك بعيادة نورث سايد. أنا مساعد العيادة بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "هل تقبلون تأمين أنثم؟ وأين أوقف السيارة؟"], ["hajib", "نعم، نقبل أنثم. الموقف مجاني خلف المبنى."], ["caller", "ممتاز، شكرًا."]], title: "أسئلة المكتب، تمت الإجابة", rows: [["السؤال", "التأمين والموقف"], ["الإجابة", "من معلومات المكتب المعتمدة"], ["الخطوة التالية", "لا شيء"]], outcome: "answered", label: "تمت الإجابة" },
      after: ["المواعيد المحجوزة تظهر في تقويمك باسم المتصل ورقمه.", "تُرسل الطلبات والرسائل إلى فريق الاستقبال للتأكيد.", "الأسئلة الطبية تُحال إلى الموظفين."],
      limits: ["بدون نصيحة طبية أو تشخيص أو فرز.", "غير متوافق مع HIPAA، وبدون BAA.", "لا ينبغي للمتصل مشاركة معلومات صحية، والأسئلة الطبية تُحال إلى الموظفين."],
      faq: [["هل يقدم نصائح طبية؟", "لا. يجيب فقط من معلومات المكتب المعتمدة ويحيل الأسئلة الطبية للموظفين."], ["هل يحجز في نظام المواعيد لدينا؟", "يحجز في تقويم جوجل أو أوتلوك. ومع نظام آخر يأخذ الطلب لمكتب الاستقبال."], ["هل هو متوافق مع HIPAA؟", "لا. استخدمه للمكالمات الإدارية فقط وتحقق من متطلباتك أولًا."]],
      related: ["salons", "law-firms", "real-estate"],
    },
  },
  "home-services": {
    en: {
      h1: "Capture new job requests while you're on a job.", line: "New service requests while your team is busy",
      lead: "Hajib collects the service request, contact details and preferred time. It tries to transfer urgent requests to your available on-call team member, and if no one answers, it takes a message and sends an alert.",
      notice: ["Urgent requests, not emergency response", "Hajib can flag and transfer urgent service calls, but it is not an emergency line. Callers with gas leaks, fire or danger are told to hang up and call 911."],
      jobs: [
        { ask: "My water heater is leaking. Can someone come today?", label: "Transfer or urgent message", outcome: "attention", note: "Transferred to the on-call tech, or an urgent message if no one answers." },
        { ask: "I need a quote for a new AC unit.", label: "Message for you", outcome: "message", note: "Address, what they need and the best time to call back." },
        { ask: "What areas do you cover?", label: "Answered", outcome: "answered", note: "From your approved service area." },
      ],
      call: { biz: "Reed Plumbing and Air", lines: [["hajib", "Thanks for calling Reed Plumbing and Air. I'm the AI assistant. How can I help?"], ["caller", "My water heater is leaking all over the garage."], ["hajib", "I'm sorry. What's your address, and is the water still running?"], ["caller", "4410 Maple Drive. Yes, it's still leaking."], ["hajib", "I'm connecting you to our on-call technician now."]], title: "Urgent job, transferred", rows: [["Problem", "Water heater leaking"], ["Address", "4410 Maple Dr"], ["Result", "Transferred to on-call tech"]], outcome: "transfer", label: "Transferred" },
      after: ["Urgent calls are transferred first, with a short intro.", "If no one answers, you get an urgent message and an alert.", "Quotes and regular jobs come as messages with the address."],
      limits: ["No guaranteed dispatch. Your team decides who goes.", "No repair or safety instructions.", "No emergency dispatch."],
      faq: [["Can it send urgent calls to my phone?", "It tries to transfer to the people you mark as available. If no one answers, it takes an urgent message and sends an alert."], ["Does it give prices?", "Only prices you approve, like a service call fee."], ["Can it book the visit?", "Into Google or Outlook calendar when connected. Otherwise your team confirms the time."]],
      related: ["auto-repair", "real-estate", "retail"],
    },
    ar: {
      h1: "استقبل طلبات عمل جديدة وأنت في موقع العمل.", line: "طلبات خدمة جديدة أثناء انشغال فريقك",
      lead: "يسجّل حاجب طلب الخدمة وبيانات التواصل والوقت المفضل، ويحاول تحويل طلبات الخدمة العاجلة إلى الفني المناوب، وإذا لم يرد أحد يسجّل رسالة ويرسل تنبيهًا.",
      notice: ["طلبات عاجلة، لا استجابة للطوارئ", "يستطيع حاجب تمييز المكالمات العاجلة وتحويلها، لكنه ليس خط طوارئ. يُطلب ممن لديه تسرّب غاز أو حريق أو خطر الاتصال بـ 911."],
      jobs: [
        { ask: "السخان يسرّب ماء. أقدر أحصل فني اليوم؟", label: "تحويل أو رسالة عاجلة", outcome: "attention", note: "يُحوّل للفني المناوب، أو رسالة عاجلة إن لم يرد أحد." },
        { ask: "أحتاج عرض سعر لمكيف جديد.", label: "رسالة لك", outcome: "message", note: "العنوان والحاجة وأفضل وقت للاتصال." },
        { ask: "أي مناطق تغطون؟", label: "تمت الإجابة", outcome: "answered", note: "من منطقة الخدمة المعتمدة." },
      ],
      call: { biz: "ريد للسباكة والتكييف", lines: [["hajib", "شكرًا لاتصالك بريد للسباكة والتكييف. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "السخان يسرّب ماء في الكراج."], ["hajib", "آسف لذلك. ما العنوان، وهل الماء ما زال يتسرب؟"], ["caller", "4410 ميبل درايف. نعم، ما زال."], ["hajib", "سأوصلك الآن بالفني المناوب."]], title: "عمل عاجل، تم تحويله", rows: [["المشكلة", "تسرّب من السخان"], ["العنوان", "4410 Maple Dr"], ["النتيجة", "حُوّل للفني المناوب"]], outcome: "transfer", label: "تم التحويل" },
      after: ["المكالمات العاجلة تُحوَّل أولًا مع تعريف قصير.", "إن لم يرد أحد تصلك رسالة عاجلة وتنبيه.", "عروض الأسعار والأعمال العادية تصل كرسائل مع العنوان."],
      limits: ["لا يضمن إرسال فني، فريقك يقرر.", "لا يعطي تعليمات إصلاح أو سلامة.", "لا يرسل فرق طوارئ."],
      faq: [["هل يحوّل المكالمات العاجلة إلى هاتفي؟", "نعم، لمن تحددهم متاحين، ويأخذ رسالة عاجلة إن لم يرد أحد."], ["هل يعطي أسعارًا؟", "فقط الأسعار التي تعتمدها، مثل رسم الزيارة."], ["هل يحجز الزيارة؟", "في تقويم جوجل أو أوتلوك بعد الربط، وإلا يؤكد فريقك الوقت."]],
      related: ["auto-repair", "real-estate", "retail"],
    },
  },
  salons: {
    en: {
      h1: "More time for clients, fewer interrupted appointments.", line: "Appointment requests and bookings",
      lead: "Hajib books services into your Google or Outlook calendar while you work, and keeps booked and requested appointments clearly apart.",
      jobs: [
        { ask: "Can I get a haircut Saturday at 11?", label: "Booked", outcome: "confirmed", note: "Booked if your calendar is connected and 11:00 is open." },
        { ask: "I want Sara, whenever she's free next week.", label: "Request", outcome: "requested", note: "Requests for a specific stylist are sent to your team to confirm." },
        { ask: "How much is a beard trim?", label: "Answered", outcome: "answered", note: "From your approved price list." },
      ],
      call: { biz: "Studio Noor", lines: [["hajib", "Thanks for calling Studio Noor. I'm the AI assistant. How can I help?"], ["caller", "Can I book a haircut for Saturday morning?"], ["hajib", "Saturday at 11:00 is open. Can I have your name?"], ["caller", "Lena."], ["hajib", "You're booked, Lena. Saturday at 11:00 for a haircut."]], title: "Haircut booked", rows: [["Service", "Haircut, 45 min"], ["Time", "Saturday 11:00 AM"], ["Calendar", "Connected"]], outcome: "confirmed", label: "Booked in calendar" },
      after: ["Bookings go straight into your calendar.", "Requests for a specific stylist or an unlisted time come as messages.", "Changes and cancellations are passed to you as messages."],
      limits: ["Books only into Google Calendar or Microsoft Outlook.", "Requests for a specific stylist are sent to your team to confirm.", "No deposits or payments."],
      faq: [["Can it book with a specific stylist?", "It passes the preference on as a request for your team to confirm."], ["Does it cancel appointments?", "It takes the cancellation as a message for you."], ["Does it send reminders?", "No. Texting is not available."]],
      related: ["clinics", "retail", "restaurants"],
    },
    ar: {
      h1: "وقت أكثر لزبائنك ومقاطعات أقل أثناء العمل.", line: "طلبات المواعيد والحجوزات",
      lead: "يحجز حاجب الخدمات في تقويم جوجل أو أوتلوك وأنت تعمل، ويفصل بوضوح بين المواعيد المحجوزة والمطلوبة.",
      jobs: [
        { ask: "أبغى قص شعر السبت الساعة ١١.", label: "محجوز", outcome: "confirmed", note: "يُحجز إن كان تقويمك مربوطًا والساعة ١١ متاحة." },
        { ask: "أبغى سارة، أي وقت تكون فاضية الأسبوع الجاي.", label: "طلب", outcome: "requested", note: "يُنقل طلب الحجز مع الموظف أو الموظفة المفضلة إلى فريقك للتأكيد." },
        { ask: "كم سعر تهذيب اللحية؟", label: "تمت الإجابة", outcome: "answered", note: "من قائمة الأسعار المعتمدة." },
      ],
      call: { biz: "ستوديو نور", lines: [["hajib", "شكرًا لاتصالك بستوديو نور. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "أبغى أحجز قص شعر صباح السبت."], ["hajib", "السبت الساعة ١١ متاح. ما اسمك؟"], ["caller", "لينا."], ["hajib", "تم الحجز يا لينا. السبت الساعة ١١ لقص الشعر."]], title: "قص شعر محجوز", rows: [["الخدمة", "قص شعر، ٤٥ دقيقة"], ["الوقت", "السبت ١١ ص"], ["التقويم", "مربوط"]], outcome: "confirmed", label: "محجوز في التقويم" },
      after: ["الحجوزات تدخل تقويمك مباشرة.", "طلب موظفة معينة أو وقت غير متاح يصل كرسالة.", "التعديل والإلغاء يصلانك كرسائل."],
      limits: ["يحجز في تقويم جوجل أو أوتلوك فقط.", "طلبات الحجز مع موظفة معينة تُرسل إلى فريقك للتأكيد.", "بدون عربون أو مدفوعات."],
      faq: [["هل يحجز مع موظفة معينة؟", "ينقل الرغبة كطلب ليؤكده فريقك."], ["هل يلغي المواعيد؟", "يأخذ الإلغاء كرسالة لك."], ["هل يرسل تذكيرات؟", "لا، الرسائل النصية غير متاحة."]],
      related: ["clinics", "retail", "restaurants"],
    },
  },
  "auto-repair": {
    en: {
      h1: "Answer the shop phone without stopping the job.", line: "Repair requests and callbacks",
      lead: "Hajib captures the vehicle details, the concern and a callback number, answers your approved questions, and passes repair-status questions to your team.",
      jobs: [
        { ask: "My 2016 Camry makes a grinding noise when I brake.", label: "Message for you", outcome: "message", note: "Make, model, year, what they hear, callback number. No diagnosis." },
        { ask: "Is my car ready yet?", label: "Message for you", outcome: "message", note: "Hajib can't see job status, so it takes a callback request." },
        { ask: "How much is an oil change?", label: "Answered", outcome: "answered", note: "Only prices you approve." },
      ],
      call: { biz: "Eastside Auto", lines: [["hajib", "Thanks for calling Eastside Auto. I'm the AI assistant. How can I help?"], ["caller", "My 2016 Camry grinds when I brake."], ["hajib", "I'll pass that to the team. What's the best number to call you back?"], ["caller", "317 555 0133."], ["hajib", "Thanks. I'll send your request to the team so they can follow up."]], title: "Repair request", rows: [["Vehicle", "2016 Toyota Camry"], ["Problem", "Grinding when braking"], ["Callback", "(317) 555-0133"]], outcome: "message", label: "Message for you" },
      after: ["Each request arrives with the vehicle and problem written out.", "Status questions come as callback requests.", "Approved prices are quoted as you wrote them."],
      limits: ["No diagnosis or repair advice.", "No quotes beyond the prices you approve.", "No live job status."],
      faq: [["Can it tell customers if their car is ready?", "No. It takes a callback request."], ["Does it quote repairs?", "Only fixed prices you approve, like an oil change."], ["Can I try a call?", "Yes. Try the restaurant demo to see how Hajib handles a call."]],
      related: ["home-services", "retail", "real-estate"],
    },
    ar: {
      h1: "استقبل مكالمات الورشة دون تعطيل العمل.", line: "طلبات الإصلاح ومعاودة الاتصال",
      lead: "يسجّل حاجب بيانات السيارة والمشكلة ورقم الاتصال، ويجيب عن أسئلتك المعتمدة، ويحيل الاستفسارات عن حالة إصلاح السيارة إلى فريقك.",
      jobs: [
        { ask: "كامري ٢٠١٦ تطلع صوت احتكاك لما أضغط فرامل.", label: "رسالة لك", outcome: "message", note: "النوع والموديل والسنة والصوت ورقم الاتصال، بدون تشخيص." },
        { ask: "سيارتي جاهزة؟", label: "رسالة لك", outcome: "message", note: "لا يطّلع حاجب على حالة الإصلاح، فيسجّل طلب معاودة الاتصال." },
        { ask: "كم سعر تغيير الزيت؟", label: "تمت الإجابة", outcome: "answered", note: "الأسعار التي تعتمدها فقط." },
      ],
      call: { biz: "إيست سايد أوتو", lines: [["hajib", "شكرًا لاتصالك بإيست سايد أوتو. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "كامري ٢٠١٦ تطلع صوت لما أفرمل."], ["hajib", "سأبلغ الفريق. ما أفضل رقم للاتصال بك؟"], ["caller", "317 555 0133."], ["hajib", "شكرًا. سيتصل بك أحدهم اليوم."]], title: "طلب إصلاح", rows: [["السيارة", "تويوتا كامري ٢٠١٦"], ["المشكلة", "صوت عند الفرملة"], ["الاتصال", "(317) 555-0133"]], outcome: "message", label: "رسالة لك" },
      after: ["كل طلب يصل ومعه السيارة والمشكلة مكتوبة.", "أسئلة الحالة تصل كطلبات اتصال.", "الأسعار المعتمدة تُذكر كما كتبتها."],
      limits: ["بدون تشخيص أو نصائح إصلاح.", "بدون عروض أسعار غير التي تعتمدها.", "لا يعرف حالة العمل الآن."],
      faq: [["هل يخبر العميل إن كانت سيارته جاهزة؟", "لا، يسجّل طلب معاودة الاتصال."], ["هل يسعّر الإصلاحات؟", "الأسعار الثابتة التي تعتمدها فقط، مثل تغيير الزيت."], ["هل يمكنني تجربة مكالمة؟", "نعم. جرّب مكالمة المطعم التجريبية لترى كيف يتعامل حاجب مع المكالمات."]],
      related: ["home-services", "retail", "real-estate"],
    },
  },
  "real-estate": {
    en: {
      h1: "Turn property inquiries into follow-up opportunities.", line: "Listing questions and showing requests",
      lead: "Hajib answers from the listing facts you approve, captures showing requests and callback details, and sends them to your agents to follow up.",
      jobs: [
        { ask: "Is the house on Elm Street still available?", label: "Message for you", outcome: "message", note: "Hajib doesn't know live availability. It takes the caller's details for you." },
        { ask: "Can I see it this weekend?", label: "Showing request", outcome: "requested", note: "Booked if your calendar is connected, otherwise a request." },
        { ask: "How many bedrooms does it have?", label: "Answered", outcome: "answered", note: "From the listing facts you approved." },
      ],
      call: { biz: "Keystone Realty", lines: [["hajib", "Thanks for calling Keystone Realty. I'm the AI assistant. How can I help?"], ["caller", "I saw the sign on Elm Street. How many bedrooms?"], ["hajib", "It has three bedrooms and two baths. Would you like an agent to call you about a showing?"], ["caller", "Yes, Saturday if possible."], ["hajib", "I'll pass that on. Can I have your name and number?"]], title: "Showing request", rows: [["Property", "Elm Street listing"], ["Wants", "Showing on Saturday"], ["Status", "Agent to call back"]], outcome: "requested", label: "Showing request" },
      after: ["Every inquiry arrives with the property and the caller's number.", "Showing requests go to your calendar or to you to confirm.", "Leads can go to HubSpot or GoHighLevel."],
      limits: ["No live listing availability.", "No price negotiation or advice.", "Facts only from what you approve."],
      faq: [["Does it know which listings are available?", "Only what you add to your answers. Keep them up to date."], ["Can it send leads to my CRM?", "Yes, to HubSpot or GoHighLevel, or through Zapier or Make."], ["Can I try a call?", "Yes. Try the restaurant demo to see how Hajib handles a call."]],
      related: ["law-firms", "home-services", "retail"],
    },
    ar: {
      h1: "تابع استفسارات العقارات وطلبات المعاينة بسهولة.", line: "أسئلة العقارات وطلبات المعاينة",
      lead: "يجيب حاجب من معلومات العقار التي تعتمدها، ويسجّل طلبات المعاينة وبيانات التواصل، ويرسلها إلى وكلائك للمتابعة.",
      jobs: [
        { ask: "البيت في شارع إلم ما زال متاح؟", label: "رسالة لك", outcome: "message", note: "لا يعرف حاجب التوفر الآن، فيأخذ بيانات المتصل لك." },
        { ask: "أقدر أشوفه هذا الويكند؟", label: "طلب معاينة", outcome: "requested", note: "يُحجز إن كان تقويمك مربوطًا، وإلا يصبح طلبًا." },
        { ask: "كم غرفة نوم فيه؟", label: "تمت الإجابة", outcome: "answered", note: "من معلومات العقار المعتمدة." },
      ],
      call: { biz: "كيستون العقارية", lines: [["hajib", "شكرًا لاتصالك بكيستون العقارية. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "شفت اللوحة في شارع إلم. كم غرفة نوم؟"], ["hajib", "ثلاث غرف نوم وحمّامان. هل تريد أن يتصل بك وكيل لترتيب معاينة؟"], ["caller", "نعم، السبت إن أمكن."], ["hajib", "سأبلغه. ما اسمك ورقمك؟"]], title: "طلب معاينة", rows: [["العقار", "شارع إلم"], ["الطلب", "معاينة يوم السبت"], ["الحالة", "الوكيل سيتصل"]], outcome: "requested", label: "طلب معاينة" },
      after: ["كل استفسار يصل ومعه العقار ورقم المتصل.", "طلبات المعاينة تذهب لتقويمك أو إليك للتأكيد.", "يمكن إرسال العملاء إلى HubSpot أو GoHighLevel."],
      limits: ["لا يعرف توفر العقارات الآن.", "بدون تفاوض أو نصائح.", "المعلومات فقط مما تعتمده."],
      faq: [["هل يعرف العقارات المتاحة؟", "فقط ما تضيفه إلى إجاباتك، فأبقها محدّثة."], ["هل يرسل العملاء إلى نظامي؟", "نعم، إلى HubSpot أو GoHighLevel، أو عبر Zapier أو Make."], ["هل يمكنني تجربة مكالمة؟", "نعم. جرّب مكالمة المطعم التجريبية لترى كيف يتعامل حاجب مع المكالمات."]],
      related: ["law-firms", "home-services", "retail"],
    },
  },
  "law-firms": {
    en: {
      h1: "Collect new-client inquiries while you focus on your practice.", line: "New-client inquiries and callbacks",
      lead: "Hajib collects basic contact information and a brief, non-confidential inquiry for your staff to review: name, number, type of inquiry and a good time to call back. It does not give legal advice.",
      notice: ["Keep intake minimal", "Calls can be transcribed and stored. Hajib asks only for a short description, not case details, and does not disclose case details. It does not create an attorney-client relationship or give legal advice."],
      jobs: [
        { ask: "I need help with a lease dispute.", label: "Consultation request", outcome: "requested", note: "Type of inquiry and callback time only." },
        { ask: "Do you handle immigration cases?", label: "Answered", outcome: "answered", note: "From your approved practice areas." },
        { ask: "Can I sue my landlord?", label: "Passed to attorney", outcome: "message", note: "No legal advice. It offers a callback." },
      ],
      call: { biz: "Hale and Rivera Law", lines: [["hajib", "Thanks for calling Hale and Rivera Law. I'm the firm's AI assistant. I can't give legal advice, but I can take a message. How can I help?"], ["caller", "I have a problem with my landlord."], ["hajib", "I can take your contact details and send a brief inquiry for the firm to review. What's your name, number and a good time to reach you?"], ["caller", "Maria, 317 555 0188, after 4."]], title: "Consultation request", rows: [["Matter", "Landlord, tenant"], ["Callback", "After 4 PM"], ["Details", "Kept short on purpose"]], outcome: "requested", label: "Consultation request" },
      after: ["Inquiries arrive with only the basics.", "Your team decides whether to call back.", "Conflict checks stay with your firm."],
      limits: ["No legal advice.", "Does not form an attorney-client relationship.", "Transcripts are stored. Confidentiality and retention are your firm's decision to review."],
      faq: [["Does it give legal advice?", "No, and it says so at the start of the call."], ["Does it run conflict checks?", "No. It takes the basics so your team can."], ["Can I try a call?", "Yes. Try the restaurant demo to see how Hajib handles a call."]],
      related: ["real-estate", "clinics", "retail"],
    },
    ar: {
      h1: "استقبل استفسارات العملاء الجدد بينما تركز على عملك.", line: "استفسارات العملاء الجدد ومعاودة الاتصال",
      lead: "يسجّل حاجب بيانات التواصل واستفسارًا قصيرًا غير سري ليراجعه فريقك: الاسم والرقم ونوع الاستفسار ووقتًا مناسبًا للاتصال. ولا يقدم استشارات قانونية.",
      notice: ["اجعل الاستقبال مختصرًا", "قد تُفرَّغ المكالمات نصيًا وتُحفظ نصًا. يسأل حاجب عن وصف قصير فقط، لا تفاصيل القضية. ولا ينشئ علاقة محامٍ بموكل ولا يقدم نصيحة قانونية."],
      jobs: [
        { ask: "أحتاج مساعدة في نزاع إيجار.", label: "طلب استشارة", outcome: "requested", note: "نوع القضية ووقت الاتصال فقط." },
        { ask: "هل تتعاملون مع قضايا الهجرة؟", label: "تمت الإجابة", outcome: "answered", note: "من مجالات العمل المعتمدة." },
        { ask: "هل أقدر أرفع قضية على المالك؟", label: "للمحامي", outcome: "message", note: "لا يقدم استشارات قانونية، ويمكنه تسجيل طلب معاودة اتصال." },
      ],
      call: { biz: "مكتب هيل وريفيرا للمحاماة", lines: [["hajib", "شكرًا لاتصالك بمكتب هيل وريفيرا. أنا مساعد يعمل بالذكاء الاصطناعي للمكتب. لا أقدم نصيحة قانونية، لكن أستطيع أخذ رسالة. كيف أساعدك؟"], ["caller", "عندي مشكلة مع المالك."], ["hajib", "سأطلب من محامٍ الاتصال بك. ما اسمك ورقمك ووقت مناسب؟"], ["caller", "ماريا، 317 555 0188، بعد الرابعة."]], title: "طلب استشارة", rows: [["القضية", "مالك ومستأجر"], ["الاتصال", "بعد الرابعة"], ["التفاصيل", "مختصرة عمدًا"]], outcome: "requested", label: "طلب استشارة" },
      after: ["تصل الاستفسارات بالأساسيات فقط.", "فريقك يقرر الاتصال.", "فحص تعارض المصالح يبقى عند مكتبك."],
      limits: ["بدون نصيحة قانونية.", "لا ينشئ علاقة محامٍ بموكل.", "النصوص محفوظة، ومراجعة السرية ومدة الحفظ قرار مكتبك."],
      faq: [["هل يقدم نصيحة قانونية؟", "لا، ويقول ذلك في بداية المكالمة."], ["هل يفحص تعارض المصالح؟", "لا، يأخذ الأساسيات ليقوم فريقك بذلك."], ["هل يمكنني تجربة مكالمة؟", "نعم. جرّب مكالمة المطعم التجريبية لترى كيف يتعامل حاجب مع المكالمات."]],
      related: ["real-estate", "clinics", "retail"],
    },
  },
  masjids: {
    en: {
      h1: "A helpful answer for your community, even after office hours.", line: "Prayer times, programs and hall requests",
      lead: "Hajib answers prayer time and program questions from the schedule you approve, in Arabic or English, and passes hall, nikah and janazah requests to your office.",
      notice: ["No religious rulings", "Hajib shares only the schedule and information you approve. Questions that need a ruling are passed to the imam or office."],
      jobs: [
        { ask: "When is Maghrib today?", label: "Answered", outcome: "answered", note: "From your approved prayer schedule." },
        { ask: "Is there weekend Quran school for kids?", label: "Answered", outcome: "answered", note: "From your approved program list." },
        { ask: "I'd like to book the hall for a nikah.", label: "Request for the office", outcome: "requested", note: "Date and contact passed to the office to confirm." },
      ],
      call: { biz: "Al-Noor Center", lines: [["hajib", "As-salamu alaykum, you've reached Al-Noor Center. I'm the AI assistant. How can I help?"], ["caller", "متى صلاة الجمعة هذا الأسبوع؟"], ["hajib", "الجمعة الأولى الساعة 1:15 ظهرًا، والثانية الساعة 2:15."], ["caller", "جزاك الله خيرًا."]], title: "Jumuah time question", rows: [["Caller language", "Arabic"], ["Answer", "1:15 PM and 2:15 PM"], ["Source", "Your approved schedule"]], outcome: "answered", label: "Answered" },
      after: ["Hall, nikah and janazah requests go to your office with a callback number.", "Questions that need the imam are passed on, not answered.", "Digests show what your community asked this week."],
      limits: ["No fatwas or religious rulings.", "Times only from your approved schedule. Keep iqama times updated.", "No donation handling."],
      faq: [["Where do prayer times come from?", "From the schedule you approve. Hajib does not calculate or invent times."], ["Can it take donations?", "No."], ["Can callers choose Arabic or English?", "Yes. Hajib responds in either language and can switch during the call."]],
      related: ["clinics", "law-firms", "retail"],
    },
    ar: {
      h1: "يساعد حاجب المصلّين في الحصول على المعلومات، حتى بعد انتهاء الدوام.", line: "مواقيت الصلاة والبرامج وحجز القاعة",
      lead: "يجيب حاجب عن مواقيت الصلاة والبرامج من الجدول الذي تعتمده، بالعربية أو الإنجليزية، ويحيل طلبات القاعة وعقود القران والجنائز إلى المكتب.",
      notice: ["بدون فتاوى", "يشارك حاجب فقط الجدول والمعلومات التي تعتمدها، والأسئلة التي تحتاج حكمًا تُحال للإمام أو المكتب."],
      jobs: [
        { ask: "متى المغرب اليوم؟", label: "تمت الإجابة", outcome: "answered", note: "من جدول الصلاة المعتمد." },
        { ask: "هل توجد مدرسة قرآن للأطفال في نهاية الأسبوع؟", label: "تمت الإجابة", outcome: "answered", note: "من قائمة البرامج المعتمدة." },
        { ask: "أبغى أحجز القاعة لعقد قران.", label: "طلب للمكتب", outcome: "requested", note: "التاريخ وبيانات التواصل للمكتب ليؤكد." },
      ],
      call: { biz: "مركز النور", lines: [["hajib", "السلام عليكم، وصلت إلى مركز النور. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "متى صلاة الجمعة هذا الأسبوع؟"], ["hajib", "الجمعة الأولى الساعة 1:15 ظهرًا، والثانية الساعة 2:15."], ["caller", "جزاك الله خيرًا."]], title: "سؤال عن وقت الجمعة", rows: [["لغة المتصل", "العربية"], ["الإجابة", "1:15 و2:15 ظهرًا"], ["المصدر", "جدولك المعتمد"]], outcome: "answered", label: "تمت الإجابة" },
      after: ["طلبات القاعة وعقود القران والجنائز تذهب للمكتب مع رقم للاتصال.", "الأسئلة التي تحتاج الإمام تُحال ولا تُجاب.", "الملخص يعرض ما سأل عنه مجتمعك هذا الأسبوع."],
      limits: ["بدون فتاوى أو أحكام شرعية.", "المواقيت من جدولك المعتمد فقط، فحدّث أوقات الإقامة.", "لا يتعامل مع التبرعات."],
      faq: [["من أين تأتي مواقيت الصلاة؟", "من الجدول الذي تعتمده. لا يحسب حاجب المواقيت ولا يخترعها."], ["هل يأخذ التبرعات؟", "لا."], ["هل يستطيع المتصل اختيار العربية أو الإنجليزية؟", "نعم. يرد حاجب بأي من اللغتين ويمكنه التبديل أثناء المكالمة."]],
      related: ["clinics", "law-firms", "retail"],
    },
  },
  retail: {
    en: {
      h1: "Keep helping customers at the counter.", line: "Hours, returns and product questions",
      lead: "Hajib answers hours, returns and the questions you approve, and turns \"do you have it?\" into a request for your staff to check.",
      jobs: [
        { ask: "Do you have this in a size 10?", label: "Request for staff", outcome: "requested", note: "Hajib can't see stock, so staff check and call back." },
        { ask: "What's your return policy?", label: "Answered", outcome: "answered", note: "Your policy, as you wrote it." },
        { ask: "Are you open on Sunday?", label: "Answered", outcome: "answered", note: "From your approved hours." },
      ],
      call: { biz: "Corner Goods", lines: [["hajib", "Thanks for calling Corner Goods. I'm the AI assistant. How can I help?"], ["caller", "Do you have the blue rain jacket in medium?"], ["hajib", "I'll pass your stock question to the team so they can check availability. What's your name and number?"], ["caller", "Jen, 317 555 0101."]], title: "Stock check request", rows: [["Item", "Blue rain jacket, medium"], ["Callback", "(317) 555-0101"], ["Status", "Staff to check"]], outcome: "requested", label: "Request for staff" },
      after: ["Stock questions arrive as requests with the item and size.", "Your team checks and calls back.", "Approved answers handle the rest."],
      limits: ["No live stock or holds.", "Return rules only as you approve them.", "No payments."],
      faq: [["Can it check stock?", "No. It takes the request for your staff."], ["Can it hold an item?", "No. It takes the request and your team decides."], ["Can I try a call?", "Yes. Try the restaurant demo to see how Hajib handles a call."]],
      related: ["wholesale", "restaurants", "salons"],
    },
    ar: {
      h1: "واصل خدمة عملائك داخل المتجر.", line: "ساعات العمل والاسترجاع وأسئلة المنتجات",
      lead: "يجيب حاجب عن ساعات العمل والاسترجاع والأسئلة التي تعتمدها، ويحوّل سؤال «هل عندكم؟» إلى طلب يتحقق منه موظفوك.",
      jobs: [
        { ask: "عندكم هذا المقاس ١٠؟", label: "طلب للموظفين", outcome: "requested", note: "لا يتصل حاجب بمخزون المتجر مباشرة، فيتحقق الموظفون ويعاودون الاتصال." },
        { ask: "ما سياسة الاسترجاع؟", label: "تمت الإجابة", outcome: "answered", note: "سياستك كما كتبتها." },
        { ask: "هل تفتحون يوم الأحد؟", label: "تمت الإجابة", outcome: "answered", note: "من ساعات العمل المعتمدة." },
      ],
      call: { biz: "كورنر قودز", lines: [["hajib", "شكرًا لاتصالك بكورنر قودز. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "عندكم الجاكيت الأزرق مقاس وسط؟"], ["hajib", "لا أستطيع التحقق من المخزون، لكن سأسأل الفريق. ما اسمك ورقمك؟"], ["caller", "جين، 317 555 0101."]], title: "طلب تحقق من المخزون", rows: [["الصنف", "جاكيت أزرق، وسط"], ["الاتصال", "(317) 555-0101"], ["الحالة", "الموظفون سيتحققون"]], outcome: "requested", label: "طلب للموظفين" },
      after: ["أسئلة المخزون تصل كطلبات بالصنف والمقاس.", "يتحقق فريقك ويتصل.", "الإجابات المعتمدة تتولى الباقي."],
      limits: ["لا يعرف المخزون ولا يحجز المنتجات.", "قواعد الاسترجاع كما تعتمدها فقط.", "بدون مدفوعات."],
      faq: [["هل يتحقق من المخزون؟", "لا، يأخذ الطلب لموظفيك."], ["هل يحجز منتجًا؟", "لا، يأخذ الطلب وفريقك يقرر."], ["هل يمكنني تجربة مكالمة؟", "نعم. جرّب مكالمة المطعم التجريبية لترى كيف يتعامل حاجب مع المكالمات."]],
      related: ["wholesale", "restaurants", "salons"],
    },
  },
  wholesale: {
    en: {
      h1: "Capture reorders without stopping warehouse work.", line: "Reorders captured and read back",
      lead: "Hajib captures reorder requests with item, quantity and account name, reads them back to the caller, and sends them to your team to check and enter.",
      jobs: [
        { ask: "Reorder 10 cases of the rose water, same as last time.", label: "Reorder request", outcome: "requested", note: "Item, quantity and account, read back, for your team to confirm." },
        { ask: "What's my price on the 100 ml bottles?", label: "Passed to sales", outcome: "message", note: "Account-specific pricing and credit requests are sent to your sales team." },
        { ask: "What time can I pick up?", label: "Answered", outcome: "answered", note: "From your approved pickup hours." },
      ],
      call: { biz: "Midwest Supply Co.", lines: [["hajib", "Thanks for calling Midwest Supply. I'm the AI assistant. How can I help?"], ["caller", "I need 10 cases of rose water for Corner Market."], ["hajib", "Ten cases of rose water for Corner Market. I'll send that to the team to confirm. Anything else?"], ["caller", "That's it."]], title: "Reorder request", rows: [["Account", "Corner Market"], ["Item", "Rose water, 10 cases"], ["Status", "Team to confirm and enter"]], outcome: "requested", label: "Reorder request" },
      after: ["Your team receives each reorder as the caller confirmed it, with the account name.", "Your team checks stock and price, then enters the order.", "Price and credit questions go to a sales rep."],
      limits: ["Does not create orders in your ERP or system.", "No stock, account price or credit answers.", "Callers are not verified. Confirm the account before shipping."],
      faq: [["Does it put orders into our system?", "No. It sends a read-back request for your team to enter."], ["Will it share customer prices?", "No. Price questions go to your sales team."], ["Can I try a call?", "Yes. Try the restaurant demo to see how Hajib handles a call."]],
      related: ["retail", "restaurants", "home-services"],
    },
    ar: {
      h1: "استقبل طلبات إعادة التوريد دون تعطيل عمل المستودع.", line: "تسجيل طلبات إعادة التوريد ومراجعتها مع المتصل",
      lead: "يسجّل حاجب طلبات إعادة التوريد بالصنف والكمية واسم الحساب، ويراجعها مع المتصل، ثم يرسلها إلى فريقك للتحقق وإدخالها.",
      jobs: [
        { ask: "أبغى ١٠ كراتين ماء ورد، نفس المرة الماضية.", label: "طلب إعادة توريد", outcome: "requested", note: "يُعاد ذكر الصنف والكمية واسم العميل للتأكد من الطلب، ثم يؤكده فريقك." },
        { ask: "كم سعري على علب ١٠٠ مل؟", label: "للمبيعات", outcome: "message", note: "لا يشارك حاجب أسعار الحسابات أبدًا، ويتصل بك مندوب." },
        { ask: "متى أقدر أستلم؟", label: "تمت الإجابة", outcome: "answered", note: "من مواعيد الاستلام المعتمدة." },
      ],
      call: { biz: "ميدويست للتوريد", lines: [["hajib", "شكرًا لاتصالك بميدويست للتوريد. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟"], ["caller", "أبغى ١٠ كراتين ماء ورد لكورنر ماركت."], ["hajib", "عشر كراتين ماء ورد لكورنر ماركت. سأرسلها للفريق ليؤكد. شيء آخر؟"], ["caller", "بس كذا."]], title: "طلب إعادة شراء", rows: [["الحساب", "كورنر ماركت"], ["الصنف", "ماء ورد، ١٠ كراتين"], ["الحالة", "الفريق سيؤكد ويُدخل"]], outcome: "requested", label: "طلب إعادة توريد" },
      after: ["يصل كل طلب إلى فريقك كما أكده المتصل، مع اسم الحساب.", "يتحقق فريقك من المخزون والسعر ثم يُدخل الطلب.", "أسئلة الأسعار والائتمان تذهب للمندوب."],
      limits: ["لا ينشئ طلبات في نظامك.", "لا يجيب عن المخزون أو أسعار الحسابات أو الائتمان.", "لا يتحقق من هوية المتصل، فأكّد الحساب قبل الشحن."],
      faq: [["هل يدخل الطلبات في نظامنا؟", "لا، يرسل الطلب بعد مراجعته مع المتصل ليُدخله فريقك."], ["هل يشارك أسعار العملاء؟", "لا، أسئلة الأسعار تذهب لفريق المبيعات."], ["هل يمكنني تجربة مكالمة؟", "نعم. جرّب مكالمة المطعم التجريبية لترى كيف يتعامل حاجب مع المكالمات."]],
      related: ["retail", "restaurants", "home-services"],
    },
  },
};
