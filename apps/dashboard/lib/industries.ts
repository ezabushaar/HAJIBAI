// One landing page per industry, in English and Arabic. Every claim is something HAJIB does today:
// answers from approved information, takes messages, books into Google Calendar (where the owner
// connects it; otherwise it takes booking requests for the team to confirm), takes phone orders
// (where the owner turns it on), transfers to staff, flags calls to check. It takes no payments and
// sends no texts today, so neither is claimed. Reviewed against the v3 claims audit, Jan 2027.

export type IndustrySlug =
  | "restaurants"
  | "clinics"
  | "home-services"
  | "salons"
  | "auto-repair"
  | "real-estate"
  | "law-firms"
  | "masjids"
  | "retail"
  | "wholesale";

type Copy = {
  name: string;
  title: string;
  sub: string;
  asks: string[];
  does: Array<[string, string]>;
  sample: Array<["hajib" | "caller", string]>;
  faq: Array<[string, string]>;
};

export type Industry = { slug: IndustrySlug; demo: boolean; icon: string; en: Copy; ar: Copy };

export const INDUSTRIES: Industry[] = [
  {
    slug: "restaurants",
    demo: true,
    icon: "M7 3v8a2 2 0 0 0 2 2v8M11 3v8M15 3c-1.5 2-2 4-2 7h3v11",
    en: {
      name: "Restaurants",
      title: "Never miss a dinner-rush order again.",
      sub: "Hajib answers in English or Arabic, takes the order, reads it back, and sends it to your team while the kitchen keeps cooking.",
      asks: ["Are you open now?", "Do you deliver to my area?", "Is the meat halal?", "I want two shawarma plates for pickup."],
      does: [
        ["Takes phone orders", "Checks items and prices against your menu, reads the order back, and saves it marked Order."],
        ["Answers the usual questions", "Hours, delivery area, parking, halal, catering, from answers you approved."],
        ["Speaks your callers' language", "Switches between English and Arabic in the same call."],
        ["Answers when you can't", "Busy line, after hours or a full dining room: whenever your line forwards to Hajib, callers get an answer instead of voicemail."],
      ],
      sample: [
        ["hajib", "Thank you for calling Bayt Grill. I'm the AI assistant. How can I help?"],
        ["caller", "Can I get two chicken shawarma plates for pickup?"],
        ["hajib", "Two chicken shawarma plates, $14.99 each. Ready in about 25 minutes. What name should I put it under?"],
        ["caller", "Omar. Thanks!"],
      ],
      faq: [
        ["Does it take orders on the phone?", "Yes, when you turn on phone orders. It only offers items and prices from your approved menu, reads the order back and saves it for your team to confirm."],
        ["Can it send orders to Square, Clover or Toast?", "Not yet. Orders land in your HAJIB inbox and email today. A point-of-sale connection comes when restaurants ask for it."],
      ],
    },
    ar: {
      name: "المطاعم",
      title: "لا تفوّت طلبًا في وقت الذروة بعد اليوم.",
      sub: "يرد حاجب على كل مكالمة بالعربية أو الإنجليزية، ويأخذ الطلب ويقرؤه على المتصل، ويرسله إلى فريقك والمطبخ مشغول.",
      asks: ["هل أنتم مفتوحون الآن؟", "هل توصلون إلى منطقتي؟", "هل اللحم حلال؟", "أريد صحني شاورما للاستلام."],
      does: [
        ["يأخذ الطلبات بالهاتف", "يتحقق من الأصناف والأسعار في قائمتك، ويقرأ الطلب على المتصل، ويحفظه بعلامة «طلب»."],
        ["يجيب على الأسئلة المعتادة", "الساعات ومنطقة التوصيل والمواقف والحلال والتموين، من إجابات اعتمدتها."],
        ["يتحدث بلغة عملائك", "ينتقل بين العربية والإنجليزية في المكالمة نفسها."],
        ["يردّ حين لا تستطيع", "خط مشغول أو بعد الدوام أو صالة ممتلئة: متى ما حوّلت خطك إلى حاجب، يجد المتصل من يجيبه بدل البريد الصوتي."],
      ],
      sample: [
        ["hajib", "أهلًا بك، شكرًا لاتصالك ببيت الشواء. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟"],
        ["caller", "أبغى صحنين شاورما دجاج استلام."],
        ["hajib", "صحنان شاورما دجاج، كل صحن 14.99 دولار. جاهز خلال 25 دقيقة تقريبًا. باسم مين الطلب؟"],
        ["caller", "عمر. شكرًا!"],
      ],
      faq: [
        ["هل يأخذ الطلبات بالهاتف؟", "نعم، عندما تفعّل استقبال الطلبات. لا يعرض إلا الأصناف والأسعار من قائمتك المعتمدة، ويقرأ الطلب ويحفظه ليؤكده فريقك."],
        ["هل يرسل الطلبات إلى أنظمة نقاط البيع؟", "ليس بعد. تصل الطلبات اليوم إلى صندوق حاجب وبريدك. يأتي الربط بأنظمة البيع حين تطلبه المطاعم."],
      ],
    },
  },
  {
    slug: "clinics",
    demo: true,
    icon: "M12 6v12M6 12h12M4 4h16v16H4z",
    en: {
      name: "Clinics and dental offices",
      title: "Your front desk, answering every patient call.",
      sub: "Hajib answers questions about hours, insurance and directions, books appointments into Google Calendar, and flags urgent calls for your staff.",
      asks: ["Do you take my insurance?", "Can I get an appointment this week?", "Where do I park?", "I need to move my appointment."],
      does: [
        ["Books the appointment", "Into the open times in your Google Calendar. With another scheduling system, it takes the request for your front desk to confirm."],
        ["Answers from your approved info", "Insurance, hours, new patients, directions. Never medical advice."],
        ["Points emergencies to 911", "Callers with an emergency are told to hang up and call 911. Hajib does not call for help."],
        ["Flags calls to check", "Anything it was unsure about shows up for your team to review."],
      ],
      sample: [
        ["hajib", "Thank you for calling Northside Family Clinic. I'm the clinic's AI assistant. How can I help?"],
        ["caller", "Do you take Anthem?"],
        ["hajib", "Yes, we accept Anthem. Thursday at 9:30 AM is open. Shall I book it?"],
        ["caller", "Yes, please."],
      ],
      faq: [
        ["Does it give medical advice?", "No. It answers only from the information you approve and never diagnoses or advises."],
        ["Does it book into our scheduling system?", "It books straight into Google Calendar. With another scheduling system, it takes the request and your front desk confirms it."],
      ],
    },
    ar: {
      name: "العيادات وعيادات الأسنان",
      title: "مكتب استقبالك يرد على كل مريض.",
      sub: "يجيب حاجب عن الساعات والتأمين والاتجاهات، ويحجز المواعيد في تقويم جوجل، وينبّه فريقك إلى المكالمات العاجلة.",
      asks: ["هل تقبلون تأميني؟", "هل يوجد موعد هذا الأسبوع؟", "أين أركن السيارة؟", "أريد تغيير موعدي."],
      does: [
        ["يحجز الموعد", "في الأوقات المتاحة بتقويم جوجل. ومع نظام مواعيد آخر، يأخذ الطلب ليؤكده مكتب الاستقبال."],
        ["يجيب من معلوماتك المعتمدة", "التأمين والساعات والمرضى الجدد والاتجاهات. دون أي نصيحة طبية."],
        ["يوجّه الطوارئ إلى 911", "يُطلب من المتصل في حالة الطوارئ إنهاء المكالمة والاتصال بـ 911. حاجب لا يتصل بالطوارئ بنفسه."],
        ["يحدد المكالمات للمراجعة", "كل ما لم يكن متأكدًا منه يظهر لفريقك لمراجعته."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك بعيادة نورث سايد. أنا مساعد العيادة الذكي. كيف أقدر أساعدك؟"],
        ["caller", "هل تقبلون تأمين أنثم؟"],
        ["hajib", "نعم، نقبل أنثم. الخميس الساعة ٩:٣٠ صباحًا متاح. أحجزه لك؟"],
        ["caller", "نعم، لو سمحت."],
      ],
      faq: [
        ["هل يقدم نصائح طبية؟", "لا. يجيب فقط من المعلومات التي تعتمدها، ولا يشخّص ولا ينصح."],
        ["هل يحجز في نظام المواعيد لدينا؟", "يحجز مباشرة في تقويم جوجل. مع نظام مواعيد آخر، يأخذ الطلب ويؤكده مكتب الاستقبال."],
      ],
    },
  },
  {
    slug: "home-services",
    demo: true,
    icon: "M14.5 5.5a3.5 3.5 0 0 0-4.6 4.6L4 16v4h4l5.9-5.9a3.5 3.5 0 0 0 4.6-4.6l-2.3 2.3-2.4-.6-.6-2.4z",
    en: {
      name: "HVAC, plumbing and home services",
      title: "Every missed call is a job someone else gets.",
      sub: "Hajib answers while you are on a roof or under a sink, takes the job details, and marks the urgent ones so you call back first.",
      asks: ["My heat stopped working.", "How much is a service call?", "Do you cover my town?", "Can someone come today?"],
      does: [
        ["Takes the job details", "Problem, address, best time and callback number, in one clean message."],
        ["Marks emergencies urgent", "No heat, no water or a leak goes to the top, with an email to you right away."],
        ["Quotes your standard fees", "Trip fee and service call price, only as you approved them."],
        ["Can transfer to you", "If you allow it, urgent callers are put through to your phone."],
      ],
      sample: [
        ["hajib", "Thanks for calling Rapid Comfort. I'm the AI assistant. What's going on?"],
        ["caller", "Our furnace stopped and it's freezing."],
        ["hajib", "I'm sorry. I'll mark this urgent. What's the address and the best number to reach you?"],
        ["caller", "42 Oak Street, and this number is fine."],
      ],
      faq: [
        ["Will it promise a time?", "No. It takes the details and tells the caller the team will call back. You decide the time."],
        ["Can it reach me in an emergency?", "Yes. Urgent calls email you at once, and live transfer can ring your phone if you turn it on."],
      ],
    },
    ar: {
      name: "التكييف والسباكة والخدمات المنزلية",
      title: "كل مكالمة فائتة عمل يذهب لغيرك.",
      sub: "يرد حاجب وأنت على السطح أو تحت المغسلة، ويأخذ تفاصيل العمل، ويحدد العاجل منها لتعاود الاتصال به أولًا.",
      asks: ["التدفئة توقفت.", "كم سعر زيارة الفني؟", "هل تغطون منطقتي؟", "هل يمكن أن يأتي أحد اليوم؟"],
      does: [
        ["يأخذ تفاصيل العمل", "المشكلة والعنوان والوقت المناسب ورقم التواصل، في رسالة واحدة واضحة."],
        ["يحدد الطوارئ كعاجلة", "انقطاع التدفئة أو الماء أو تسرب يصعد إلى الأعلى، مع رسالة إليك فورًا."],
        ["يذكر رسومك المعتادة", "رسوم الزيارة وسعر الفحص، كما اعتمدتها فقط."],
        ["يمكنه تحويل المكالمة إليك", "إن سمحت، تُحوّل المكالمات العاجلة إلى هاتفك."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك برابيد كمفورت. أنا مساعد ذكاء اصطناعي. ما المشكلة؟"],
        ["caller", "الفرن توقف والبيت بارد جدًا."],
        ["hajib", "آسف لذلك. سأحدد الطلب كعاجل. ما العنوان وأفضل رقم للتواصل؟"],
        ["caller", "42 شارع أوك، وهذا الرقم مناسب."],
      ],
      faq: [
        ["هل يَعِد بموعد؟", "لا. يأخذ التفاصيل ويخبر المتصل أن الفريق سيعاود الاتصال. أنت من يحدد الموعد."],
        ["هل يصل إليّ في الطوارئ؟", "نعم. تصلك رسالة فورية بالمكالمات العاجلة، ويمكن للتحويل المباشر أن يرن هاتفك إن فعّلته."],
      ],
    },
  },
  {
    slug: "salons",
    demo: true,
    icon: "M6 6a2 2 0 1 0 0-.01M6 18a2 2 0 1 0 0-.01M8 7l12 10M8 17 20 7",
    en: {
      name: "Salons and barbershops",
      title: "Book more chairs without picking up the phone.",
      sub: "Hajib answers while your hands are busy, tells callers your prices, and books appointments into your Google Calendar.",
      asks: ["How much is a haircut?", "Do you take walk-ins?", "Can I book Saturday at 2?", "Do you have a women-only area?"],
      does: [
        ["Books the appointment", "Service, day, time and name, into the open times in your Google Calendar."],
        ["Shares your price list", "Only the prices you approved, never a guess."],
        ["Answers in English or Arabic", "Many callers feel more at home in their own language."],
        ["Remembers returning clients", "Regulars are greeted by name the next time they call."],
      ],
      sample: [
        ["hajib", "Thank you for calling Lina Beauty Studio. I'm the salon's AI assistant. Would you like to book?"],
        ["caller", "Yes, a blowout on Saturday afternoon."],
        ["hajib", "A blowout is $35. I'll request Saturday afternoon. What name and number should the studio use?"],
        ["caller", "Sara, this number."],
      ],
      faq: [
        ["Does it confirm the booking itself?", "No. It takes the request and your team confirms it, so you never double-book."],
        ["Can it handle cancellations?", "It takes the cancellation as a message and marks it for your team."],
      ],
    },
    ar: {
      name: "الصالونات ومحلات الحلاقة",
      title: "احجز كراسي أكثر دون أن ترفع الهاتف.",
      sub: "يرد حاجب ويداك مشغولتان، ويخبر المتصلين بأسعارك، ويحجز المواعيد في تقويم جوجل.",
      asks: ["كم سعر قص الشعر؟", "هل تستقبلون بدون موعد؟", "هل أحجز السبت الساعة 2؟", "هل يوجد قسم للنساء فقط؟"],
      does: [
        ["يحجز الموعد", "الخدمة واليوم والوقت والاسم، في الأوقات المتاحة بتقويم جوجل."],
        ["يشارك قائمة أسعارك", "الأسعار التي اعتمدتها فقط، دون تخمين."],
        ["يجيب بالعربية أو الإنجليزية", "كثير من العملاء يرتاحون بلغتهم."],
        ["يتذكر العملاء الدائمين", "يُحيّا العميل المعتاد باسمه في المكالمة التالية."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك بستوديو لينا. أنا مساعد الصالون الذكي. هل تريدين حجزًا؟"],
        ["caller", "نعم، تسريحة سشوار يوم السبت بعد الظهر."],
        ["hajib", "السشوار بـ35 دولارًا. سأطلب السبت بعد الظهر. ما الاسم والرقم الذي يتواصل عليه الستوديو؟"],
        ["caller", "سارة، هذا الرقم."],
      ],
      faq: [
        ["هل يؤكد الحجز بنفسه؟", "لا. يأخذ الطلب ويؤكده فريقك، فلا يتكرر الحجز أبدًا."],
        ["هل يتعامل مع الإلغاء؟", "يأخذ الإلغاء كرسالة ويحددها لفريقك."],
      ],
    },
  },
  {
    slug: "auto-repair",
    demo: false,
    icon: "M5 13l1.5-4.5A2 2 0 0 1 8.4 7h7.2a2 2 0 0 1 1.9 1.5L19 13M4 13h16v4H4zM7 17v2M17 17v2",
    en: {
      name: "Auto repair shops",
      title: "Answer every car problem, even with your hands in an engine.",
      sub: "Hajib takes the make, model and problem, answers your standard questions, and lines up the callbacks.",
      asks: ["My check engine light is on.", "How much for an oil change?", "Are you open Saturday?", "Is my car ready?"],
      does: [
        ["Takes the car details", "Year, make, model, problem and a callback number."],
        ["Quotes standard services", "Oil change, inspection and diagnostic fees, as you approved them."],
        ["Handles status calls", "Takes the message so a mechanic calls back with the update."],
        ["Speaks English and Arabic", "Every customer understood the first time."],
      ],
      sample: [
        ["hajib", "Thanks for calling the shop. I'm the AI assistant. How can I help?"],
        ["caller", "My brakes are squeaking. Can you look at them?"],
        ["hajib", "Yes. What's the year, make and model, and a good number to reach you?"],
        ["caller", "2018 Camry, this number."],
      ],
      faq: [["Will it diagnose the car?", "No. It takes the details so a mechanic can call back."], ["Can it tell callers their car is ready?", "Not on its own today. It takes the message and your team calls back."]],
    },
    ar: {
      name: "ورش السيارات",
      title: "رد على كل عطل حتى ويداك في المحرك.",
      sub: "يأخذ حاجب نوع السيارة وموديلها والمشكلة، ويجيب على أسئلتك المعتادة، ويرتب مكالمات المتابعة.",
      asks: ["ضوء فحص المحرك مضاء.", "كم سعر تغيير الزيت؟", "هل تفتحون السبت؟", "هل سيارتي جاهزة؟"],
      does: [
        ["يأخذ بيانات السيارة", "السنة والنوع والموديل والمشكلة ورقم التواصل."],
        ["يذكر أسعار الخدمات المعتادة", "تغيير الزيت والفحص ورسوم التشخيص كما اعتمدتها."],
        ["يتعامل مع السؤال عن الحالة", "يأخذ الرسالة ليعاود الميكانيكي الاتصال بالتحديث."],
        ["يتحدث العربية والإنجليزية", "يُفهم كل عميل من أول مرة."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك بالورشة. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟"],
        ["caller", "الفرامل تصدر صوتًا. ممكن تفحصونها؟"],
        ["hajib", "نعم. ما سنة السيارة ونوعها وموديلها، وأفضل رقم للتواصل؟"],
        ["caller", "كامري 2018، هذا الرقم."],
      ],
      faq: [["هل يشخّص العطل؟", "لا. يأخذ التفاصيل ليعاود الميكانيكي الاتصال."], ["هل يخبر المتصل أن سيارته جاهزة؟", "ليس بمفرده اليوم. يأخذ الرسالة ويعاود فريقك الاتصال."]],
    },
  },
  {
    slug: "real-estate",
    demo: false,
    icon: "M3 11 12 4l9 7M5 10v10h14V10M10 20v-5h4v5",
    en: {
      name: "Real estate",
      title: "Turn every sign call into a lead.",
      sub: "Hajib answers listing and rental calls day and night, collects the buyer's details, and sends you hot leads first.",
      asks: ["Is the house on Elm Street still available?", "How many bedrooms?", "Can I see it this weekend?", "Do you manage rentals?"],
      does: [
        ["Captures every lead", "Name, number, what they want and their timeline, tagged New lead."],
        ["Answers listing basics", "From the listing details you approve."],
        ["Requests showings", "Takes the preferred time for you to confirm."],
        ["Shows dollars from leads", "Add your average deal and your dashboard estimates what the leads are worth."],
      ],
      sample: [
        ["hajib", "Thanks for calling. I'm the AI assistant. How can I help?"],
        ["caller", "Is the 3-bedroom on Elm still available?"],
        ["hajib", "Yes, it is. Would you like to request a showing? What name and number should the agent use?"],
        ["caller", "Sure, Dana, this number."],
      ],
      faq: [["Will it negotiate price?", "No. It shares only approved facts and passes everything else to you."], ["Does it work for rentals?", "Yes. Add your rental details and it answers the same way."]],
    },
    ar: {
      name: "العقارات",
      title: "حوّل كل مكالمة لافتة إلى عميل محتمل.",
      sub: "يرد حاجب على مكالمات البيع والإيجار ليلًا ونهارًا، ويجمع بيانات المشتري، ويرسل لك العملاء الجادين أولًا.",
      asks: ["هل البيت في شارع إلم ما زال متاحًا؟", "كم غرفة نوم؟", "هل أراه نهاية الأسبوع؟", "هل تديرون الإيجارات؟"],
      does: [
        ["يلتقط كل عميل محتمل", "الاسم والرقم وما يريده وموعده، بوسم «عميل جديد»."],
        ["يجيب عن أساسيات العقار", "من تفاصيل العقار التي تعتمدها."],
        ["يطلب مواعيد المعاينة", "يأخذ الوقت المفضل لتؤكده."],
        ["يُظهر قيمة العملاء", "أضف متوسط قيمة الصفقة وتقدّر لوحة التحكم قيمة العملاء المحتملين."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟"],
        ["caller", "هل البيت ذو الثلاث غرف في إلم متاح؟"],
        ["hajib", "نعم، متاح. هل تريد طلب معاينة؟ ما الاسم والرقم للوكيل؟"],
        ["caller", "أكيد، دانة، هذا الرقم."],
      ],
      faq: [["هل يفاوض على السعر؟", "لا. يشارك الحقائق المعتمدة فقط ويحيل الباقي إليك."], ["هل يعمل للإيجارات؟", "نعم. أضف تفاصيل الإيجار ويجيب بالطريقة نفسها."]],
    },
  },
  {
    slug: "law-firms",
    demo: false,
    icon: "M12 3v18M5 7h14M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z",
    en: {
      name: "Law firms",
      title: "Every new client call answered, every time.",
      sub: "Hajib answers intake calls, collects the basics of the matter, and passes them to your team, without ever giving legal advice.",
      asks: ["Do you handle immigration cases?", "How much is a consultation?", "I was in a car accident.", "Can I speak to an attorney?"],
      does: [
        ["Takes intake details", "Name, contact, type of matter and urgency."],
        ["Answers practice questions", "Practice areas, consultation fees and office hours, as you approve."],
        ["Never gives legal advice", "Callers are told an attorney will follow up."],
        ["Flags urgent matters", "Court dates and deadlines go to the top of your list."],
      ],
      sample: [
        ["hajib", "Thank you for calling the law office. I'm the AI assistant. How can I help?"],
        ["caller", "Do you do family law?"],
        ["hajib", "Yes. I can take a few details so an attorney can call you back. What's your name and number?"],
        ["caller", "Maria, this number."],
      ],
      faq: [["Is it confidential?", "Calls are stored in your private dashboard. Audio is not recorded."], ["Will it give advice?", "Never. It collects details and an attorney follows up."]],
    },
    ar: {
      name: "مكاتب المحاماة",
      title: "كل مكالمة من عميل جديد مُجابة، دائمًا.",
      sub: "يرد حاجب على مكالمات العملاء الجدد، ويجمع أساسيات القضية، ويحيلها إلى فريقك، دون أن يقدم أي استشارة قانونية.",
      asks: ["هل تتولون قضايا الهجرة؟", "كم رسوم الاستشارة؟", "تعرضت لحادث سيارة.", "هل أتحدث مع محامٍ؟"],
      does: [
        ["يأخذ بيانات القضية", "الاسم والتواصل ونوع القضية ومدى استعجالها."],
        ["يجيب عن مجالات العمل", "مجالات الممارسة ورسوم الاستشارة والساعات كما تعتمدها."],
        ["لا يقدم استشارة قانونية", "يُخبر المتصل أن محاميًا سيتابع معه."],
        ["يحدد القضايا العاجلة", "مواعيد المحاكم والمهل تصعد إلى أعلى قائمتك."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك بمكتب المحاماة. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟"],
        ["caller", "هل تتولون قضايا الأحوال الشخصية؟"],
        ["hajib", "نعم. سآخذ بعض التفاصيل ليعاود محامٍ الاتصال بك. ما اسمك ورقمك؟"],
        ["caller", "ماريا، هذا الرقم."],
      ],
      faq: [["هل المكالمات سرية؟", "تُحفظ في لوحتك الخاصة، ولا يُسجَّل الصوت."], ["هل يقدم استشارة؟", "أبدًا. يجمع التفاصيل ويتابع المحامي."]],
    },
  },
  {
    slug: "masjids",
    demo: true,
    icon: "M12 3c2 2 4 3 4 6v1H8V9c0-3 2-4 4-6zM5 21V12h14v9M10 21v-4a2 2 0 0 1 4 0v4",
    en: {
      name: "Masjids and community centers",
      title: "Prayer times, programs and bookings, answered day and night.",
      sub: "Hajib answers \"when is Maghrib today?\" with calculated prayer times, explains your programs, and takes hall and nikah requests for the office.",
      asks: ["When is Jumuah?", "What time is Maghrib today?", "Do you have weekend school?", "Can I book the hall for a nikah?"],
      does: [
        ["Gives prayer times", "Calculated adhan times for any date, and your own iqama schedule."],
        ["Explains programs", "Weekend school, halaqas and events from your approved info."],
        ["Takes booking requests", "Hall, nikah and janazah requests for the office to confirm."],
        ["Arabic and English", "Elders and youth alike are answered in their language."],
      ],
      sample: [
        ["hajib", "Assalamu alaikum, thank you for calling Al-Noor Community Center. I'm the AI assistant. How can I help?"],
        ["caller", "What time is Jumuah this week?"],
        ["hajib", "First Jumuah is at 1:15 PM and the second at 2:15 PM."],
        ["caller", "JazakAllah khair."],
      ],
      faq: [["How does it know prayer times?", "It calculates adhan times for your city. Iqama times come from your own schedule."], ["Can it take donations?", "No. It can tell callers how to donate, from your approved info."]],
    },
    ar: {
      name: "المساجد والمراكز المجتمعية",
      title: "مواقيت الصلاة والبرامج والحجوزات، ليلًا ونهارًا.",
      sub: "يجيب حاجب عن «متى المغرب اليوم؟» بمواقيت محسوبة، ويشرح برامجكم، ويأخذ طلبات حجز القاعة وعقود القران للمكتب.",
      asks: ["متى صلاة الجمعة؟", "متى المغرب اليوم؟", "هل لديكم مدرسة نهاية الأسبوع؟", "هل أحجز القاعة لعقد قران؟"],
      does: [
        ["يعطي مواقيت الصلاة", "مواقيت الأذان المحسوبة لأي تاريخ، وجدول الإقامة الخاص بكم."],
        ["يشرح البرامج", "مدرسة نهاية الأسبوع والحلقات والفعاليات من معلوماتكم المعتمدة."],
        ["يأخذ طلبات الحجز", "طلبات القاعة وعقد القران والجنائز ليؤكدها المكتب."],
        ["العربية والإنجليزية", "يُجاب الكبار والشباب بلغتهم."],
      ],
      sample: [
        ["hajib", "السلام عليكم، شكرًا لاتصالك بمركز النور. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟"],
        ["caller", "متى صلاة الجمعة هذا الأسبوع؟"],
        ["hajib", "الجمعة الأولى الساعة 1:15 ظهرًا، والثانية الساعة 2:15."],
        ["caller", "جزاك الله خيرًا."],
      ],
      faq: [["كيف يعرف مواقيت الصلاة؟", "يحسب مواقيت الأذان لمدينتكم. وتأتي مواقيت الإقامة من جدولكم."], ["هل يستقبل التبرعات؟", "لا. يمكنه إخبار المتصل بطريقة التبرع من معلوماتكم المعتمدة."]],
    },
  },
  {
    slug: "retail",
    demo: false,
    icon: "M4 8h16l-1 12H5zM8 8V6a4 4 0 0 1 8 0v2",
    en: {
      name: "Shops and retail",
      title: "Answer \"do you have it?\" without leaving the register.",
      sub: "Hajib answers hours, returns and product questions from your approved info, and takes messages for anything it can't.",
      asks: ["Are you open Sunday?", "Do you have this in stock?", "What's your return policy?", "Where are you located?"],
      does: [
        ["Answers store questions", "Hours, location, returns and parking."],
        ["Takes product requests", "What they want and how to reach them, for your staff to check."],
        ["Works through rush hours", "Calls get answered while staff serve customers."],
        ["English and Arabic", "No caller turned away by language."],
      ],
      sample: [
        ["hajib", "Thanks for calling. I'm the store's AI assistant. How can I help?"],
        ["caller", "What's your return policy?"],
        ["hajib", "Returns within 14 days with a receipt, for store credit or refund."],
        ["caller", "Perfect, thanks."],
      ],
      faq: [["Does it know live stock?", "Not yet. It takes the request and your staff check and call back."], ["Can it put items on hold?", "It takes a hold request as a message for your team."]],
    },
    ar: {
      name: "المتاجر",
      title: "أجب عن «هل هذا متوفر؟» دون أن تترك الكاشير.",
      sub: "يجيب حاجب عن الساعات والإرجاع وأسئلة المنتجات من معلوماتك المعتمدة، ويأخذ رسائل لما لا يعرفه.",
      asks: ["هل تفتحون الأحد؟", "هل هذا متوفر؟", "ما سياسة الإرجاع؟", "أين موقعكم؟"],
      does: [
        ["يجيب عن أسئلة المتجر", "الساعات والموقع والإرجاع والمواقف."],
        ["يأخذ طلبات المنتجات", "ما يريده العميل وطريقة التواصل، ليتحقق فريقك."],
        ["يعمل وقت الزحام", "كل مكالمة مُجابة وفريقك يخدم العملاء."],
        ["العربية والإنجليزية", "لا يُرد أي متصل بسبب اللغة."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك. أنا مساعد المتجر الذكي. كيف أقدر أساعدك؟"],
        ["caller", "ما سياسة الإرجاع؟"],
        ["hajib", "الإرجاع خلال 14 يومًا مع الإيصال، برصيد أو استرداد."],
        ["caller", "ممتاز، شكرًا."],
      ],
      faq: [["هل يعرف المخزون الفعلي؟", "ليس بعد. يأخذ الطلب ويتحقق فريقك ويعاود الاتصال."], ["هل يحجز المنتجات؟", "يأخذ طلب الحجز كرسالة لفريقك."]],
    },
  },
  {
    slug: "wholesale",
    demo: false,
    icon: "M3 7h11v10H3zM14 10h4l3 3v4h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01",
    en: {
      name: "Wholesale and distribution",
      title: "Take reorders by phone, even when the warehouse is loud.",
      sub: "Hajib answers your store customers, takes reorders item by item, and sends them to your team to confirm.",
      asks: ["I need to reorder five cases.", "What's my delivery day?", "Do you have the new flavors?", "What's the minimum order?"],
      does: [
        ["Takes reorders", "Item, quantity and account name, read back and saved as Order."],
        ["Answers account questions", "Delivery days, minimums and hours from your approved info."],
        ["Knows returning accounts", "Store owners are greeted by name."],
        ["Arabic and English", "Many store owners prefer Arabic. Hajib does both."],
      ],
      sample: [
        ["hajib", "Thanks for calling. I'm the AI assistant. How can I help?"],
        ["caller", "I need five cases of the mint and three of the grape."],
        ["hajib", "Five cases mint and three cases grape. What store name is this for?"],
        ["caller", "Main Street Market."],
      ],
      faq: [["Does it check stock?", "Not live. It takes the order and your team confirms what's available."], ["Can it give account pricing?", "Only prices you approve for callers. Special pricing stays with your team."]],
    },
    ar: {
      name: "تجارة الجملة والتوزيع",
      title: "خذ طلبات إعادة الشراء بالهاتف حتى والمستودع صاخب.",
      sub: "يرد حاجب على أصحاب المتاجر، ويأخذ الطلبات صنفًا صنفًا، ويرسلها لفريقك ليؤكدها.",
      asks: ["أحتاج خمس كراتين.", "متى يوم التوصيل؟", "هل وصلت النكهات الجديدة؟", "ما الحد الأدنى للطلب؟"],
      does: [
        ["يأخذ طلبات إعادة الشراء", "الصنف والكمية واسم الحساب، يقرؤها ويحفظها كطلب."],
        ["يجيب عن أسئلة الحساب", "أيام التوصيل والحد الأدنى والساعات من معلوماتك المعتمدة."],
        ["يعرف الحسابات الدائمة", "يُحيّا أصحاب المتاجر بأسمائهم."],
        ["العربية والإنجليزية", "كثير من أصحاب المتاجر يفضلون العربية، وحاجب يتقن الاثنتين."],
      ],
      sample: [
        ["hajib", "شكرًا لاتصالك. أنا مساعد ذكاء اصطناعي. كيف أقدر أساعدك؟"],
        ["caller", "أحتاج خمس كراتين نعناع وثلاث عنب."],
        ["hajib", "خمس كراتين نعناع وثلاث كراتين عنب. لأي متجر الطلب؟"],
        ["caller", "مين ستريت ماركت."],
      ],
      faq: [["هل يتحقق من المخزون؟", "ليس مباشرة. يأخذ الطلب ويؤكد فريقك المتوفر."], ["هل يعطي أسعار الحسابات الخاصة؟", "فقط الأسعار التي تعتمدها للمتصلين. الأسعار الخاصة تبقى مع فريقك."]],
    },
  },
];

export const industry = (slug: string) => INDUSTRIES.find((i) => i.slug === slug) ?? null;
