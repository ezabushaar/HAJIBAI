// Words for the public site, in English and Arabic, written from the brand book's voice page:
// clear, calm, courteous, honest. Every line describes something the product is built to do today.
// It answers from approved information and takes messages. It does not book or transfer yet, so
// neither is claimed. No prices live here: the price is read from Stripe.

export type Locale = "en" | "ar";

export type ScriptLine = { who: "hajib" | "caller"; text: string; lang: "en" | "ar"; gloss?: string };

export type LandingCopy = {
  nav: { how: string; industries: string; pricing: string; questions: string; signIn: string; start: string; other: string };
  hero: { overline: string; lines: string[]; body: string; cta: string; second: string; note: string; listen: string; pause: string; listenNote: string; closing: string };
  card: { incoming: string; live: string; business: string; caller: string; reply: string; chips: [string, string]; caption: string };
  how: { overline: string; title: string; steps: Array<[string, string]> };
  sample: { overline: string; title: string; intro: string; hajib: string; caller: string; lines: ScriptLine[]; notesTitle: string; notes: string[] };
  industries: { overline: string; title: string; items: Array<[string, string]> };
  expect: { overline: string; doesTitle: string; does: Array<[string, string]>; wontTitle: string; wont: string[] };
  setup: { overline: string; title: string; steps: Array<[string, string]> };
  pricing: { overline: string; title: string; per: string; pending: string; includesTitle: string; includes: string[]; cta: string };
  faq: { overline: string; title: string; items: Array<[string, string]> };
  footer: { terms: string; privacy: string };
};

export const COPY: Record<Locale, LandingCopy> = {
  en: {
    nav: { how: "How it works", industries: "Industries", pricing: "Pricing", questions: "Questions", signIn: "Sign in", start: "Get started", other: "العربية" },
    hero: {
      overline: "Voice receptionist for business",
      lines: ["Every call", "deserves", "an answer."],
      body: "HAJIB.AI is the voice receptionist that answers your calls, understands what people need, and gives them an answer or takes a message for your team.",
      cta: "Set up your receptionist",
      second: "See a sample call",
      note: "Private pilot. Callers hear nothing until you approve it.",
      listen: "Hear Hajib",
      pause: "Pause",
      listenNote: "A real Hajib voice. Tap to listen.",
      closing: "Your phone rings. Hajib answers.",
    },
    card: {
      incoming: "Incoming call",
      live: "Live",
      business: "Northside Dental",
      caller: "Are you open on Saturday?",
      reply: "Yes. We are open Saturday from 9 a.m. to 1 p.m.",
      chips: ["Answered", "English"],
      caption: "Sample call. The business and the caller are invented.",
    },
    how: {
      overline: "How it works",
      title: "A caller speaks. Hajib listens and answers.",
      steps: [
        ["The phone rings", "Hajib answers at once, at any hour."],
        ["It understands", "It listens and works out what the caller needs, in English or Arabic."],
        ["It answers, or takes a message", "Callers hear the answers you approved. Anything else becomes a message for your team."],
      ],
    },
    sample: {
      overline: "A sample call",
      title: "From hello to a message on your desk.",
      intro: "An evening call to a restaurant. The names are invented.",
      hajib: "Hajib",
      caller: "Caller",
      lines: [
        { who: "hajib", lang: "en", text: "Thank you for calling Cedar Street Grill. I am an AI assistant. How can I help you?" },
        { who: "caller", lang: "en", text: "What time do you close tonight?" },
        { who: "hajib", lang: "en", text: "We are open until 10 p.m. tonight." },
        { who: "caller", lang: "ar", text: "ممكن أترك رسالة للمدير؟", gloss: "Can I leave a message for the manager?" },
        { who: "hajib", lang: "ar", text: "بالتأكيد. ما اسمك، وعلى أي رقم نعاود الاتصال بك؟", gloss: "Of course. What is your name, and what number should we call back?" },
      ],
      notesTitle: "What to notice",
      notes: [
        "It says it is an AI in its first sentence, on every call.",
        "Tonight's hours come from the schedule the restaurant entered. With no schedule, it says it is not sure.",
        "The caller switched to Arabic, so Hajib did too.",
        "The message reaches the dashboard with the name, the callback number and a short summary.",
      ],
    },
    industries: {
      overline: "Industries",
      title: "One receptionist. Every kind of business.",
      items: [
        ["Clinics", "Opening hours, directions and messages for the front desk."],
        ["Restaurants", "Hours, location and messages for the manager."],
        ["Retail and wholesale", "Store hours and messages for sales."],
        ["Professional services", "New-client messages with a callback number."],
        ["Nonprofits", "Program information and messages for staff."],
        ["Community organizations", "Schedules, events and general information."],
      ],
    },
    expect: {
      overline: "What to expect",
      doesTitle: "What Hajib does",
      does: [
        ["Answers every call", "Day or night, callers reach a voice that greets them with your business name."],
        ["Speaks English and Arabic", "Callers choose the language by speaking it."],
        ["Gives only approved answers", "You write the answers and approve them. If a question is not covered, Hajib says so and takes a message."],
        ["Learns your business", "It reads the pages of your website that you approve, plus any notes you paste. Questions it could not answer are listed for you, so you answer once and it knows from then on."],
        ["Knows your hours", "Your regular week, plus closures and holidays."],
        ["Files every message", "Name, callback number and a short summary, with urgent ones marked."],
      ],
      wontTitle: "What it will not do",
      wont: [
        "Pretend to be a person.",
        "Guess. No approved answer means no answer, and a message for your team instead.",
        "Record your calls. Recording is off.",
        "Give medical, legal or religious advice. Those go to your team as a message.",
        "Stand in for 911. It tells callers with an emergency to call 911 directly.",
      ],
    },
    setup: {
      overline: "Setup",
      title: "From sign-up to first call.",
      steps: [
        ["Create your account", "Sign in with your email. There is no password to remember."],
        ["Describe your business", "Your greeting, your hours and the questions callers ask most."],
        ["Choose your phone number", "Pick a local number. It is connected for you."],
        ["Approve and go live", "Nothing reaches a caller until you approve it."],
      ],
    },
    pricing: {
      overline: "Pricing",
      title: "One plan. The price is shown before you pay.",
      per: "per",
      pending: "Pricing is being set during the pilot. You can create an account and prepare your receptionist now. You will see the price before anything is charged.",
      includesTitle: "Included",
      includes: ["One local phone number", "Calls answered in English and Arabic", "Your greeting, hours and approved answers", "Messages and a call log in your dashboard"],
      cta: "Set up your receptionist",
    },
    faq: {
      overline: "Questions",
      title: "Before you start.",
      items: [
        ["Can I keep my current phone number?", "Yes. HAJIB.AI gives you a new local number, and you forward your current line to it whenever you want Hajib to answer. Moving your existing number onto HAJIB.AI is not available yet."],
        ["What if a caller asks something that has no approved answer?", "Hajib says it is not sure and offers to take a message. It does not make up an answer."],
        ["Can callers reach a person?", "Not through a live transfer yet. Hajib takes a message with a callback number and marks the urgent ones."],
        ["Who can see our messages?", "Only people signed in to your account. Each business's data is kept separate from every other."],
      ],
    },
    footer: { terms: "Terms", privacy: "Privacy" },
  },
  ar: {
    nav: { how: "كيف يعمل", industries: "القطاعات", pricing: "الأسعار", questions: "أسئلة", signIn: "تسجيل الدخول", start: "ابدأ الآن", other: "English" },
    hero: {
      overline: "موظف استقبال صوتي للأعمال",
      lines: ["كل مكالمة", "تستحق", "إجابة."],
      body: "حاجب موظف استقبال صوتي يرد على مكالماتك، ويفهم ما يحتاجه المتصل، ثم يجيبه أو يأخذ رسالة لفريقك.",
      cta: "ابدأ الآن",
      second: "شاهد مكالمة تجريبية",
      note: "مرحلة تجريبية خاصة. لا يسمع المتصلون شيئًا قبل موافقتك.",
      listen: "اسمع حاجب",
      pause: "إيقاف",
      listenNote: "صوت حقيقي من حاجب. اضغط للاستماع.",
      closing: "يرنّ هاتفك. ويرد حاجب.",
    },
    card: {
      incoming: "مكالمة واردة",
      live: "مباشر",
      business: "عيادة الشمال لطب الأسنان",
      caller: "هل تفتحون يوم السبت؟",
      reply: "نعم. نفتح يوم السبت من 9 صباحًا إلى 1 ظهرًا.",
      chips: ["تمت الإجابة", "العربية"],
      caption: "مكالمة تجريبية. اسم العيادة والمتصل غير حقيقيين.",
    },
    how: {
      overline: "كيف يعمل",
      title: "يتكلم المتصل. يستمع حاجب ويجيب.",
      steps: [
        ["يرن الهاتف", "يرد حاجب فورًا، في أي وقت."],
        ["يفهم", "يستمع ويعرف ما يحتاجه المتصل، بالعربية أو الإنجليزية."],
        ["يجيب أو يأخذ رسالة", "يسمع المتصل الإجابات التي اعتمدتها. وما عدا ذلك يصبح رسالة لفريقك."],
      ],
    },
    sample: {
      overline: "مكالمة تجريبية",
      title: "من التحية إلى رسالة على مكتبك.",
      intro: "اتصال مسائي بمطعم. الأسماء غير حقيقية.",
      hajib: "حاجب",
      caller: "المتصل",
      lines: [
        { who: "hajib", lang: "en", text: "Thank you for calling Cedar Street Grill. I am an AI assistant. How can I help you?", gloss: "شكرًا لاتصالك بمطعم سيدار ستريت. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدك؟" },
        { who: "caller", lang: "en", text: "What time do you close tonight?", gloss: "متى تغلقون الليلة؟" },
        { who: "hajib", lang: "en", text: "We are open until 10 p.m. tonight.", gloss: "نحن مفتوحون حتى الساعة 10 مساءً الليلة." },
        { who: "caller", lang: "ar", text: "ممكن أترك رسالة للمدير؟" },
        { who: "hajib", lang: "ar", text: "بالتأكيد. ما اسمك، وعلى أي رقم نعاود الاتصال بك؟" },
      ],
      notesTitle: "ما يستحق الانتباه",
      notes: [
        "يذكر أنه ذكاء اصطناعي في أول جملة، في كل مكالمة.",
        "مواعيد الليلة مأخوذة من الجدول الذي أدخله المطعم. وإن لم يوجد جدول قال إنه غير متأكد.",
        "انتقل المتصل إلى العربية، فانتقل حاجب معه.",
        "تصل الرسالة إلى لوحة التحكم ومعها الاسم ورقم معاودة الاتصال وملخص قصير.",
      ],
    },
    industries: {
      overline: "القطاعات",
      title: "موظف استقبال واحد. لكل أنواع الأعمال.",
      items: [
        ["العيادات", "مواعيد العمل والعنوان ورسائل لمكتب الاستقبال."],
        ["المطاعم", "مواعيد العمل والموقع ورسائل للمدير."],
        ["التجزئة والجملة", "مواعيد المتجر ورسائل لقسم المبيعات."],
        ["الخدمات المهنية", "رسائل العملاء الجدد مع رقم لمعاودة الاتصال."],
        ["المنظمات غير الربحية", "معلومات عن البرامج ورسائل للموظفين."],
        ["المؤسسات المجتمعية", "الجداول والفعاليات والمعلومات العامة."],
      ],
    },
    expect: {
      overline: "ما تتوقعه",
      doesTitle: "ماذا يفعل حاجب",
      does: [
        ["يرد على كل مكالمة", "ليلًا أو نهارًا، يسمع المتصل صوتًا يحييه باسم عملك."],
        ["يتحدث العربية والإنجليزية", "يختار المتصل اللغة بأن يتكلم بها."],
        ["لا يقول إلا ما اعتمدته", "أنت تكتب الإجابات وتعتمدها. وإن لم يجد إجابة معتمدة قال ذلك وأخذ رسالة."],
        ["يتعلّم عن عملك", "يقرأ صفحات موقعك التي تعتمدها وأي ملاحظات تضيفها. والأسئلة التي لم يجد لها إجابة تظهر لك، فتجيب مرة واحدة ويعرفها بعد ذلك."],
        ["يعرف مواعيد عملك", "أسبوعك المعتاد، مع أيام الإغلاق والعطل."],
        ["يحفظ كل رسالة", "الاسم ورقم معاودة الاتصال وملخص قصير، مع تمييز العاجل منها."],
      ],
      wontTitle: "ما لا يفعله",
      wont: [
        "لا يدّعي أنه إنسان.",
        "لا يخمّن. إن لم توجد إجابة معتمدة فلا إجابة، بل رسالة لفريقك.",
        "لا يسجّل مكالماتك. التسجيل متوقف.",
        "لا يقدّم نصيحة طبية أو قانونية أو دينية. هذه تصل إلى فريقك رسالةً.",
        "ليس بديلًا عن 911. يطلب ممن لديه حالة طارئة أن يتصل بـ 911 مباشرة.",
      ],
    },
    setup: {
      overline: "الإعداد",
      title: "من التسجيل إلى أول مكالمة.",
      steps: [
        ["أنشئ حسابك", "سجّل الدخول ببريدك الإلكتروني، دون كلمة مرور."],
        ["عرّف بعملك", "التحية، ومواعيد العمل، وأكثر ما يسأل عنه المتصلون."],
        ["اختر رقم الهاتف", "اختر رقمًا محليًا، ويُربط لك تلقائيًا."],
        ["اعتمد وابدأ", "لا يصل شيء إلى المتصلين قبل موافقتك."],
      ],
    },
    pricing: {
      overline: "الأسعار",
      title: "خطة واحدة. ترى السعر قبل أن تدفع.",
      per: "لكل",
      pending: "السعر قيد التحديد خلال المرحلة التجريبية. يمكنك إنشاء حساب وتجهيز موظف الاستقبال الآن، وسترى السعر قبل أي خصم.",
      includesTitle: "ما تحصل عليه",
      includes: ["رقم هاتف محلي واحد", "الرد على المكالمات بالعربية والإنجليزية", "تحيتك ومواعيدك وإجاباتك المعتمدة", "الرسائل وسجل المكالمات في لوحة التحكم"],
      cta: "ابدأ الآن",
    },
    faq: {
      overline: "أسئلة",
      title: "قبل أن تبدأ.",
      items: [
        ["هل أحتفظ برقم هاتفي الحالي؟", "نعم. يعطيك حاجب رقمًا محليًا جديدًا، وتحوّل خطك الحالي إليه متى أردت أن يرد حاجب. نقل رقمك الحالي إلى حاجب غير متاح بعد."],
        ["ماذا لو سأل المتصل عن شيء ليست له إجابة معتمدة؟", "يقول حاجب إنه غير متأكد ويعرض أخذ رسالة. لا يختلق إجابة."],
        ["هل يستطيع المتصل الوصول إلى موظف؟", "ليس بتحويل مباشر حتى الآن. يأخذ حاجب رسالة مع رقم لمعاودة الاتصال ويميّز العاجل منها."],
        ["من يرى رسائلنا؟", "من سجّل الدخول إلى حسابك فقط. بيانات كل عمل معزولة عن غيرها."],
      ],
    },
    footer: { terms: "الشروط", privacy: "الخصوصية" },
  },
};
