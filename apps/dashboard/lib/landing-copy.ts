// Words for the public page, in English and Arabic. Every claim here describes behavior the
// voice agent is built to have (see services/agent/hajib_agent/prompt.py). No prices live here:
// the price is read from Stripe.

export type Locale = "en" | "ar";

export type ScriptLine = { who: "hajib" | "caller"; text: string; lang: "en" | "ar"; gloss?: string };

export type LandingCopy = {
  nav: { how: string; pricing: string; questions: string; signIn: string; start: string; startShort: string; other: string };
  hero: { lines: [string, string]; body: string; cta: string; second: string; status: string };
  slip: {
    title: string;
    to: string; toValue: string;
    from: string; fromValue: string;
    phone: string; phoneValue: string;
    time: string; timeValue: string;
    checks: [string, string, string];
    message: string; messageValue: string;
    signed: string;
    caption: string;
  };
  call: { title: string; intro: string; hajib: string; caller: string; lines: ScriptLine[]; notesTitle: string; notes: string[] };
  does: { title: string; items: Array<[string, string]> };
  wont: { title: string; items: string[] };
  steps: { title: string; items: Array<[string, string]> };
  pricing: { title: string; per: string; pending: string; includesTitle: string; includes: string[]; cta: string };
  faq: { title: string; items: Array<[string, string]> };
  footer: { terms: string; privacy: string; place: string };
};

export const COPY: Record<Locale, LandingCopy> = {
  en: {
    nav: {
      how: "How a call goes",
      pricing: "Pricing",
      questions: "Questions",
      signIn: "Sign in",
      start: "Set up your receptionist",
      startShort: "Get started",
      other: "العربية",
    },
    hero: {
      lines: ["Every call answered.", "Every message written down."],
      body:
        "Hajib is an AI receptionist for community organizations and small businesses. It answers your line in Arabic and English, gives callers the answers you approved, and leaves you a clear message for everything else.",
      cta: "Set up your receptionist",
      second: "See how a call goes",
      status: "In private pilot. Setup is self-serve, and you approve everything before callers hear it.",
    },
    slip: {
      title: "While you were out",
      to: "For", toValue: "Front office",
      from: "From", fromValue: "Maryam H.",
      phone: "Phone", phoneValue: "(317) 555-0142",
      time: "Time", timeValue: "Tue 9:42 pm",
      checks: ["Called", "Please call back", "Urgent"],
      message: "Message",
      messageValue: "Asking about weekend class registration for two children. Mornings are best.",
      signed: "Taken by Hajib, AI receptionist",
      caption: "An example of the message Hajib leaves in your inbox after a call.",
    },
    call: {
      title: "A call, start to finish",
      intro: "An example call to a community center, after hours.",
      hajib: "Hajib",
      caller: "Caller",
      lines: [
        { who: "hajib", lang: "en", text: "Thank you for calling Al Noor Community Center. I am an AI assistant. How can I help you?" },
        { who: "caller", lang: "en", text: "Hi, what time does the office open on Saturday?" },
        { who: "hajib", lang: "en", text: "The office is open Saturday from 10 am to 2 pm." },
        { who: "caller", lang: "ar", text: "ممكن أترك رسالة لمسؤول التسجيل؟", gloss: "Can I leave a message for the registration coordinator?" },
        { who: "hajib", lang: "ar", text: "بالتأكيد. ما اسمك، وعلى أي رقم نعاود الاتصال بك؟", gloss: "Of course. What is your name, and what number should we call back?" },
      ],
      notesTitle: "What to notice",
      notes: [
        "It says it is an AI in its first sentence, on every call.",
        "The Saturday hours come from the schedule you entered. With no schedule, it says it is not sure instead of guessing.",
        "The caller switched to Arabic, so Hajib did too.",
        "The message lands in your inbox with the name, the callback number and a short summary.",
      ],
    },
    does: {
      title: "What Hajib does",
      items: [
        ["Answers every call", "Day or night, callers reach a voice that greets them with your organization's name."],
        ["Speaks Arabic and English", "Callers pick the language by speaking it."],
        ["Gives only approved answers", "You write the answers and approve them. If a question is not covered, Hajib says so and takes a message."],
        ["Knows your hours", "Your regular week, plus one-off closures and holidays."],
        ["Files every message", "Name, callback number and a short summary, with urgent ones marked."],
      ],
    },
    wont: {
      title: "What it will not do",
      items: [
        "Pretend to be a person.",
        "Guess. No approved answer means no answer, and a message for your staff instead.",
        "Record your calls. Recording is off.",
        "Give religious rulings, or medical or legal advice. Those go to your staff as a message.",
        "Stand in for 911. It tells callers with an emergency to call 911 directly.",
      ],
    },
    steps: {
      title: "From sign-up to first call",
      items: [
        ["Create your account", "Sign in with your email. There is no password to remember."],
        ["Describe your organization", "Your greeting, your hours and the questions callers ask most."],
        ["Choose your phone number", "Pick a local number. It is connected for you automatically."],
        ["Approve and go live", "Nothing reaches a caller until you approve it."],
      ],
    },
    pricing: {
      title: "Pricing",
      per: "per",
      pending:
        "Pricing is being set during the pilot. You can create an account and prepare your receptionist now. You will see the price before anything is charged.",
      includesTitle: "What you get",
      includes: [
        "One local phone number",
        "Calls answered in Arabic and English",
        "Your own greeting, hours and approved answers",
        "Messages and a call log in your dashboard",
      ],
      cta: "Set up your receptionist",
    },
    faq: {
      title: "Questions",
      items: [
        ["Can I keep my current phone number?", "Yes. Hajib gives you a new local number, and you forward your current line to it whenever you want Hajib to answer. Moving your existing number onto Hajib is not available yet."],
        ["What if a caller asks something Hajib has no approved answer for?", "It says it is not sure and offers to take a message. It does not make up an answer."],
        ["Can callers reach a person?", "Not through a live transfer yet. Hajib takes a message with a callback number and marks the urgent ones."],
        ["Who can see our messages?", "Only people signed in to your organization's account. Each organization's data is kept separate from every other."],
      ],
    },
    footer: { terms: "Terms", privacy: "Privacy", place: "Made in Indianapolis" },
  },
  ar: {
    nav: {
      how: "كيف تجري المكالمة",
      pricing: "السعر",
      questions: "أسئلة",
      signIn: "تسجيل الدخول",
      start: "أعدّوا موظف الاستقبال",
      startShort: "ابدؤوا",
      other: "English",
    },
    hero: {
      lines: ["كل اتصال يُجاب.", "وكل رسالة تُدوَّن."],
      body:
        "حاجب موظف استقبال يعمل بالذكاء الاصطناعي للمؤسسات المجتمعية والأعمال الصغيرة. يرد على هاتفكم بالعربية والإنجليزية، ويعطي المتصلين الإجابات التي اعتمدتموها، ويترك لكم رسالة واضحة في كل ما عدا ذلك.",
      cta: "أعدّوا موظف الاستقبال",
      second: "شاهدوا كيف تجري المكالمة",
      status: "في مرحلة تجريبية خاصة. الإعداد ذاتي، ولا يسمع المتصلون شيئًا قبل اعتمادكم.",
    },
    slip: {
      title: "رسالة هاتفية في غيابكم",
      to: "إلى", toValue: "مكتب الاستقبال",
      from: "من", fromValue: "مريم ح.",
      phone: "الهاتف", phoneValue: "(317) 555-0142",
      time: "الوقت", timeValue: "الثلاثاء ٩:٤٢ مساءً",
      checks: ["اتصل", "يرجى معاودة الاتصال", "عاجل"],
      message: "الرسالة",
      messageValue: "تسأل عن التسجيل في حلقات نهاية الأسبوع لطفلين. الصباح أنسب وقت للاتصال.",
      signed: "دوّنها حاجب، موظف استقبال آلي",
      caption: "مثال للرسالة التي يتركها حاجب في صندوق رسائلكم بعد المكالمة.",
    },
    call: {
      title: "مكالمة من أولها إلى آخرها",
      intro: "مثال لاتصال بمركز مجتمعي خارج أوقات الدوام.",
      hajib: "حاجب",
      caller: "المتصل",
      lines: [
        { who: "hajib", lang: "en", text: "Thank you for calling Al Noor Community Center. I am an AI assistant. How can I help you?", gloss: "شكرًا لاتصالكم بمركز النور المجتمعي. أنا مساعد يعمل بالذكاء الاصطناعي. كيف أساعدكم؟" },
        { who: "caller", lang: "en", text: "Hi, what time does the office open on Saturday?", gloss: "مرحبًا، متى يفتح المكتب يوم السبت؟" },
        { who: "hajib", lang: "en", text: "The office is open Saturday from 10 am to 2 pm.", gloss: "المكتب مفتوح يوم السبت من العاشرة صباحًا إلى الثانية ظهرًا." },
        { who: "caller", lang: "ar", text: "ممكن أترك رسالة لمسؤول التسجيل؟" },
        { who: "hajib", lang: "ar", text: "بالتأكيد. ما اسمك، وعلى أي رقم نعاود الاتصال بك؟" },
      ],
      notesTitle: "ما يستحق الانتباه",
      notes: [
        "يذكر أنه ذكاء اصطناعي في أول جملة، في كل مكالمة.",
        "مواعيد السبت مأخوذة من الجدول الذي أدخلتموه. وإن لم يوجد جدول قال إنه غير متأكد ولم يخمّن.",
        "انتقل المتصل إلى العربية، فانتقل حاجب معه.",
        "تصل الرسالة إلى صندوقكم ومعها الاسم ورقم معاودة الاتصال وملخص قصير.",
      ],
    },
    does: {
      title: "ماذا يفعل حاجب",
      items: [
        ["يرد على كل اتصال", "ليلًا أو نهارًا، يسمع المتصل صوتًا يحييه باسم مؤسستكم."],
        ["يتحدث العربية والإنجليزية", "يختار المتصل اللغة بأن يتكلم بها."],
        ["لا يقول إلا ما اعتمدتموه", "أنتم تكتبون الإجابات وتعتمدونها. وإن لم يجد إجابة معتمدة قال ذلك وأخذ رسالة."],
        ["يعرف مواعيد دوامكم", "أسبوعكم المعتاد، مع أيام الإغلاق والعطل."],
        ["يحفظ كل رسالة", "الاسم ورقم معاودة الاتصال وملخص قصير، مع تمييز العاجل منها."],
      ],
    },
    wont: {
      title: "ما لا يفعله",
      items: [
        "لا يدّعي أنه إنسان.",
        "لا يخمّن. إن لم توجد إجابة معتمدة فلا إجابة، بل رسالة لموظفيكم.",
        "لا يسجّل مكالماتكم. التسجيل متوقف.",
        "لا يفتي ولا يقدّم نصيحة طبية أو قانونية. هذه تصل إلى موظفيكم رسالةً.",
        "ليس بديلًا عن 911. يطلب ممن لديه حالة طارئة أن يتصل بـ 911 مباشرة.",
      ],
    },
    steps: {
      title: "من التسجيل إلى أول مكالمة",
      items: [
        ["أنشئوا حسابكم", "سجّلوا الدخول ببريدكم الإلكتروني، دون كلمة مرور."],
        ["عرّفوا بمؤسستكم", "التحية، ومواعيد الدوام، وأكثر ما يسأل عنه المتصلون."],
        ["اختاروا رقم الهاتف", "اختاروا رقمًا محليًا، ويُربط لكم تلقائيًا."],
        ["اعتمدوا وابدؤوا", "لا يصل شيء إلى المتصلين قبل اعتمادكم."],
      ],
    },
    pricing: {
      title: "السعر",
      per: "لكل",
      pending:
        "السعر قيد التحديد خلال المرحلة التجريبية. يمكنكم إنشاء حساب وتجهيز موظف الاستقبال الآن، وسترون السعر قبل أي خصم.",
      includesTitle: "ما تحصلون عليه",
      includes: [
        "رقم هاتف محلي واحد",
        "الرد على المكالمات بالعربية والإنجليزية",
        "تحيتكم ومواعيدكم وإجاباتكم المعتمدة",
        "الرسائل وسجل المكالمات في لوحة التحكم",
      ],
      cta: "أعدّوا موظف الاستقبال",
    },
    faq: {
      title: "أسئلة",
      items: [
        ["هل أحتفظ برقم هاتفي الحالي؟", "نعم. يعطيكم حاجب رقمًا محليًا جديدًا، وتحوّلون خطكم الحالي إليه متى أردتم أن يرد حاجب. نقل رقمكم الحالي إلى حاجب غير متاح بعد."],
        ["ماذا لو سأل المتصل عن شيء ليست له إجابة معتمدة؟", "يقول إنه غير متأكد ويعرض أخذ رسالة. لا يختلق إجابة."],
        ["هل يستطيع المتصل الوصول إلى موظف؟", "ليس بتحويل مباشر حتى الآن. يأخذ حاجب رسالة مع رقم لمعاودة الاتصال ويميّز العاجل منها."],
        ["من يرى رسائلنا؟", "من سجّل الدخول إلى حساب مؤسستكم فقط. بيانات كل مؤسسة معزولة عن غيرها."],
      ],
    },
    footer: { terms: "الشروط", privacy: "الخصوصية", place: "صُنع في إنديانابوليس" },
  },
};
