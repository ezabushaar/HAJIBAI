// Pages for one kind of business each, in English and Arabic. Same rules as the landing page:
// every line describes something the product does today. Appointment requests and orders are
// taken for the business to confirm; nothing is booked or charged on the call, and no live
// transfer is claimed. No numbers are promised.

import type { Locale } from "./landing-copy";

export const INDUSTRIES = ["masjid", "clinic", "restaurant", "wholesale"] as const;
export type Industry = (typeof INDUSTRIES)[number];

export type IndustryCopy = {
  name: string;
  title: string;
  intro: string;
  asksTitle: string;
  asks: string[];
  doesTitle: string;
  does: Array<[string, string]>;
  careTitle: string;
  care: string[];
  cta: string;
  back: string;
};

type Chrome = { start: string; signIn: string; other: string; more: string; read: string };

export const INDUSTRY_CHROME: Record<Locale, Chrome> = {
  en: { start: "Get started", signIn: "Sign in", other: "العربية", more: "Other kinds of business", read: "Read more" },
  ar: { start: "ابدأ الآن", signIn: "تسجيل الدخول", other: "English", more: "أنواع أخرى من الأعمال", read: "اقرأ المزيد" },
};

export const INDUSTRY_COPY: Record<Locale, Record<Industry, IndustryCopy>> = {
  en: {
    masjid: {
      name: "Masjids and community centers",
      title: "Prayer times, programs and messages, answered for your community.",
      intro:
        "Callers ask when Jumuah starts, whether the office is open and who to speak to about a nikah. Hajib answers from the schedule and information your team approved, in English or Arabic.",
      asksTitle: "What callers ask",
      asks: [
        "What time is Jumuah this Friday?",
        "Is the office open today?",
        "How do I book a nikah or a hall?",
        "متى صلاة الجمعة؟",
      ],
      doesTitle: "What Hajib does",
      does: [
        ["Prayer and program times", "Read from the schedule you approved. If it is missing or out of date, it says it is not sure instead of guessing."],
        ["Eid and holiday closures", "Add Eid al-Fitr, Day of Arafah and Eid al-Adha as closed days in one tap. The dates are estimates you can adjust to your local announcement."],
        ["Arabic and English", "It answers in the caller's language and returns the salam."],
        ["Messages and requests", "Nikah, hall and counselling requests become messages with a name, a callback number and the details your team asked for."],
      ],
      careTitle: "What it will not do",
      care: [
        "It does not give religious rulings. It offers to take a message for the imam or the office.",
        "It never says a time it was not given.",
      ],
      cta: "Set up your receptionist",
      back: "Back to the home page",
    },
    clinic: {
      name: "Clinics",
      title: "The front desk phone, answered while your team is with patients.",
      intro:
        "Most calls to a clinic are about hours, directions and appointments. Hajib answers the first two from what you approved and takes appointment requests for your front desk to confirm.",
      asksTitle: "What callers ask",
      asks: ["Are you open on Saturday?", "Where do I park?", "Can I come in this week?", "Do you take new patients?"],
      doesTitle: "What Hajib does",
      does: [
        ["Hours and closures", "Your regular hours, holidays and special days, said the way people say them."],
        ["Appointment requests", "It asks what the visit is for and when the caller would like to come, then saves the request. Nothing is booked until your team calls to confirm."],
        ["Directions and policies", "Parking, location and the answers you wrote, read from your approved knowledge."],
        ["Urgent callers first", "Calls that sound urgent or upset are marked so you see them first."],
      ],
      careTitle: "What it will not do",
      care: [
        "It does not give medical advice. For an emergency it tells the caller to call the emergency number directly.",
        "It does not ask for insurance numbers, card numbers or medical records.",
      ],
      cta: "Set up your receptionist",
      back: "Back to the home page",
    },
    restaurant: {
      name: "Restaurants",
      title: "Hours, the menu and pickup orders, answered during the rush.",
      intro:
        "When the kitchen is busy, the phone still rings. Hajib answers questions about hours and the menu, and takes pickup orders for your team to confirm.",
      asksTitle: "What callers ask",
      asks: ["What time do you close tonight?", "How much is the mixed grill?", "Can I order two for pickup at six?", "Do you deliver?"],
      doesTitle: "What Hajib does",
      does: [
        ["Menu and prices", "It quotes prices exactly as you wrote them on your menu, and never adds up a total."],
        ["Pickup orders", "It takes each item, how many and the pickup time, reads the order back, then saves it for your team to confirm."],
        ["Hours and holidays", "Tonight's hours come from the schedule you entered, including holidays."],
        ["English and Arabic", "It switches when the caller switches."],
      ],
      careTitle: "What it will not do",
      care: ["It does not take card payments on the phone.", "It does not promise a ready time you did not give it."],
      cta: "Set up your receptionist",
      back: "Back to the home page",
    },
    wholesale: {
      name: "Retail and wholesale",
      title: "Store hours, product questions and orders, answered for every buyer.",
      intro:
        "Buyers call to check hours, ask about products and place repeat orders. Hajib answers from what you approved and takes orders with quantities for your sales team to confirm.",
      asksTitle: "What callers ask",
      asks: ["Are you open on Sunday?", "Do you carry this brand?", "What is your minimum order?", "I want to reorder ten cases."],
      doesTitle: "What Hajib does",
      does: [
        ["Products and prices", "Read from the services and prices you listed and the knowledge you approved, including your website."],
        ["Orders with quantities", "Items and how many, with a pickup time, read back and saved for sales to confirm."],
        ["Product names heard right", "Add your brand and product names so speech recognition expects them."],
        ["New buyers marked", "Calls from possible new customers are tagged as leads."],
      ],
      careTitle: "What it will not do",
      care: ["It does not quote a price you did not list.", "It does not confirm stock it cannot see."],
      cta: "Set up your receptionist",
      back: "Back to the home page",
    },
  },
  ar: {
    masjid: {
      name: "المساجد والمراكز المجتمعية",
      title: "أوقات الصلاة والبرامج والرسائل، بإجابة لمجتمعك.",
      intro:
        "يسأل المتصلون عن موعد صلاة الجمعة، وهل المكتب مفتوح، ومن يكلمون بخصوص عقد القران. يجيب حاجب من الجدول والمعلومات التي اعتمدها فريقك، بالعربية أو الإنجليزية.",
      asksTitle: "ما يسأله المتصلون",
      asks: ["متى صلاة الجمعة هذا الأسبوع؟", "هل المكتب مفتوح اليوم؟", "كيف أحجز لعقد قران أو للقاعة؟", "What time is Jumuah?"],
      doesTitle: "ما يفعله حاجب",
      does: [
        ["أوقات الصلاة والبرامج", "من الجدول الذي اعتمدته. إذا لم يكن موجوداً أو كان قديماً، يقول إنه غير متأكد ولا يخمّن."],
        ["إغلاق الأعياد والعطل", "أضف عيد الفطر ويوم عرفة وعيد الأضحى أيام إغلاق بضغطة واحدة. التواريخ تقديرية ويمكنك تعديلها حسب الإعلان المحلي."],
        ["العربية والإنجليزية", "يجيب بلغة المتصل ويرد السلام."],
        ["الرسائل والطلبات", "طلبات عقد القران والقاعة والاستشارة تصبح رسائل فيها الاسم ورقم معاودة الاتصال والتفاصيل التي طلبها فريقك."],
      ],
      careTitle: "ما لا يفعله",
      care: ["لا يعطي فتاوى أو أحكاماً شرعية، ويعرض أخذ رسالة للإمام أو للمكتب.", "لا يذكر أبداً وقتاً لم يُعطَ له."],
      cta: "جهّز موظف الاستقبال",
      back: "العودة إلى الصفحة الرئيسية",
    },
    clinic: {
      name: "العيادات",
      title: "هاتف الاستقبال يُجاب بينما فريقك مع المرضى.",
      intro:
        "معظم المكالمات إلى العيادة عن مواعيد العمل والعنوان والمواعيد. يجيب حاجب عن الأولى والثانية مما اعتمدته، ويأخذ طلبات المواعيد ليؤكدها مكتب الاستقبال.",
      asksTitle: "ما يسأله المتصلون",
      asks: ["هل أنتم مفتوحون يوم السبت؟", "أين أوقف السيارة؟", "هل يمكنني الحضور هذا الأسبوع؟", "هل تستقبلون مرضى جدداً؟"],
      doesTitle: "ما يفعله حاجب",
      does: [
        ["مواعيد العمل والإغلاق", "مواعيدك المعتادة والعطل والأيام الخاصة، بالطريقة التي يتكلم بها الناس."],
        ["طلبات المواعيد", "يسأل عن سبب الزيارة والوقت المفضل ثم يحفظ الطلب. لا يُحجز شيء حتى يتصل فريقك للتأكيد."],
        ["العنوان والسياسات", "المواقف والموقع والإجابات التي كتبتها، من معلوماتك المعتمدة."],
        ["المتصلون العاجلون أولاً", "المكالمات العاجلة أو التي يبدو فيها المتصل منزعجاً تُعلَّم لتراها أولاً."],
      ],
      careTitle: "ما لا يفعله",
      care: ["لا يعطي نصائح طبية. في الطوارئ يطلب من المتصل الاتصال برقم الطوارئ مباشرة.", "لا يطلب أرقام التأمين أو البطاقات أو السجلات الطبية."],
      cta: "جهّز موظف الاستقبال",
      back: "العودة إلى الصفحة الرئيسية",
    },
    restaurant: {
      name: "المطاعم",
      title: "مواعيد العمل وقائمة الطعام وطلبات الاستلام، بإجابة وقت الزحمة.",
      intro: "حين يكون المطبخ مشغولاً يظل الهاتف يرن. يجيب حاجب عن مواعيد العمل وقائمة الطعام، ويأخذ طلبات الاستلام ليؤكدها فريقك.",
      asksTitle: "ما يسأله المتصلون",
      asks: ["متى تغلقون الليلة؟", "كم سعر المشاوي المشكلة؟", "أريد طلبين للاستلام الساعة السادسة.", "هل عندكم توصيل؟"],
      doesTitle: "ما يفعله حاجب",
      does: [
        ["القائمة والأسعار", "يذكر الأسعار كما كتبتها في قائمتك تماماً، ولا يجمع إجمالياً."],
        ["طلبات الاستلام", "يأخذ كل صنف والكمية ووقت الاستلام، ويعيد قراءة الطلب، ثم يحفظه ليؤكده فريقك."],
        ["مواعيد العمل والعطل", "مواعيد الليلة من الجدول الذي أدخلته، ومعها العطل."],
        ["العربية والإنجليزية", "يغيّر اللغة حين يغيّرها المتصل."],
      ],
      careTitle: "ما لا يفعله",
      care: ["لا يأخذ مدفوعات بالبطاقة عبر الهاتف.", "لا يعد بوقت تجهيز لم تعطه إياه."],
      cta: "جهّز موظف الاستقبال",
      back: "العودة إلى الصفحة الرئيسية",
    },
    wholesale: {
      name: "التجزئة والجملة",
      title: "مواعيد المتجر وأسئلة المنتجات والطلبات، بإجابة لكل مشترٍ.",
      intro: "يتصل المشترون للتأكد من مواعيد العمل والسؤال عن المنتجات وتكرار الطلبات. يجيب حاجب مما اعتمدته، ويأخذ الطلبات بالكميات ليؤكدها فريق المبيعات.",
      asksTitle: "ما يسأله المتصلون",
      asks: ["هل أنتم مفتوحون يوم الأحد؟", "هل عندكم هذه الماركة؟", "ما الحد الأدنى للطلب؟", "أريد إعادة طلب عشرة كراتين."],
      doesTitle: "ما يفعله حاجب",
      does: [
        ["المنتجات والأسعار", "من الخدمات والأسعار التي أدرجتها والمعلومات التي اعتمدتها، ومنها موقعك."],
        ["طلبات بالكميات", "الأصناف والكميات ووقت الاستلام، تُعاد قراءتها وتُحفظ ليؤكدها فريق المبيعات."],
        ["أسماء المنتجات تُسمع صحيحة", "أضف أسماء علاماتك ومنتجاتك ليتوقعها التعرف على الكلام."],
        ["تمييز المشترين الجدد", "مكالمات العملاء المحتملين تُعلَّم كعملاء جدد."],
      ],
      careTitle: "ما لا يفعله",
      care: ["لا يذكر سعراً لم تدرجه.", "لا يؤكد توفر مخزون لا يراه."],
      cta: "جهّز موظف الاستقبال",
      back: "العودة إلى الصفحة الرئيسية",
    },
  },
};

export const isIndustry = (slug: string): slug is Industry => (INDUSTRIES as readonly string[]).includes(slug);
