// Marketing claims manifest (brief section 12). Every fact the public site states about the
// product lives here with its state and source, in English and Arabic, so pages read one copy and
// nothing drifts. Pages render only "verified" or "conditional" claims; "held" and "unknown" are
// listed so nobody markets them by mistake. Reviewed against code and production data Jan 1, 2027.
import { PLANS, dollars } from "@/lib/core/plans";

export type ClaimState = "verified" | "conditional" | "held" | "unknown";
export type Claim = { id: string; state: ClaimState; source: string; en: string; ar: string };

export const CLAIMS = {
  trial: { id: "C05", state: "verified", source: "migration 0006: trial_call_limit 50, trial_ends_at +14 days",
    en: "14 days or 50 calls, whichever comes first. No credit card.", ar: "١٤ يومًا أو ٥٠ مكالمة، أيهما أسبق. لا حاجة إلى بطاقة ائتمان." },
  keepNumber: { id: "C06", state: "verified", source: "phone setup: forwarding to a Hajib local number; no porting",
    en: "Keep your number. Forward it to Hajib when you are ready.", ar: "احتفظ برقمك، وحوّله إلى حاجب حين تكون جاهزًا." },
  bilingual: { id: "C07", state: "verified", source: "every voice speaks both; tested on a live line",
    en: "English and Arabic in the same call.", ar: "العربية والإنجليزية في المكالمة نفسها." },
  voices: { id: "C08", state: "verified", source: "lib/core/voices.ts, public/voices/manifest.json (36 samples)",
    en: "18 voices, each with an English and an Arabic sample.", ar: "١٨ صوتًا، لكل صوت عينة بالعربية وأخرى بالإنجليزية." },
  counting: { id: "C02", state: "verified", source: "private.compute_usage, migration 0068",
    en: "Your monthly usage is the higher of two numbers: calls answered, or total call minutes divided by 3. Calls under 10 seconds don't count. Callbacks made through Hajib use the same allowance.",
    ar: "يُحتسب استخدامك الشهري بالأكبر من رقمين: عدد المكالمات التي تم الرد عليها، أو مجموع دقائق المكالمات مقسومًا على ٣. لا تُحتسب المكالمات الأقصر من ١٠ ثوانٍ، ومعاودة الاتصال عبر حاجب تُحتسب من الحد نفسه." },
  atLimit: { id: "C04", state: "verified", source: "usage_settings.at_limit default 'limited'",
    en: "When you reach your monthly allowance, Hajib switches to taking messages until your next billing month. No automatic overage charges.",
    ar: "عند بلوغ الحدّ الشهري للمكالمات، يكتفي حاجب بتسجيل الرسائل حتى بداية شهر الفوترة التالي. لا رسوم إضافية تلقائية." },
  calendar: { id: "C11", state: "conditional", source: "api/calendar google + microsoft; Google tested live",
    en: "Books into Google Calendar or Microsoft Outlook once you connect it. Without a connected calendar, it takes the booking request for your team to confirm.",
    ar: "يحجز في تقويم جوجل أو أوتلوك بعد ربطه. وبدون تقويم متصل، يسجّل طلب الحجز ويرسله إلى فريقك للتأكيد." },
  crm: { id: "C12", state: "conditional", source: "lib/core/crm-sync.ts hubspot, gohighlevel",
    en: "Sends callers and call notes to HubSpot or GoHighLevel.", ar: "يرسل بيانات المتصلين وملخصات المكالمات إلى HubSpot أو GoHighLevel." },
  webhook: { id: "C13", state: "conditional", source: "per-call webhook",
    en: "Sends each finished call to Zapier or Make.", ar: "يرسل كل مكالمة منتهية إلى Zapier أو Make." },
  mcp: { id: "C14", state: "verified", source: "api/mcp, MCP 1.1; tested with Claude",
    en: "Review calls and update business information with Claude.", ar: "راجع المكالمات وحدّث معلومات نشاطك عبر Claude." },
  transfer: { id: "C16", state: "verified", source: "lib/core/transfer.ts",
    en: "Introduces the caller and their reason for calling before connecting your team. If the transfer isn't answered, Hajib can take a message and notify your team.",
    ar: "يحوّل المكالمة إلى فريقك مع تعريف بالمتصل وسبب اتصاله. وإذا لم يُجب أحد، يمكن لحاجب تسجيل رسالة وتنبيه فريقك." },
  notes: { id: "C17", state: "verified", source: "call-email.ts, notify.ts",
    en: "Email call summaries, daily and weekly reports, and priority alerts.", ar: "ملخصات المكالمات عبر البريد الإلكتروني، وتقارير يومية وأسبوعية، وتنبيهات للمكالمات ذات الأولوية." },
  transcripts: { id: "C18", state: "verified", source: "transcripts stored when transcription is on",
    en: "Call audio is not recorded. Written summaries are saved, and transcripts are available when transcription is on.", ar: "لا يُسجَّل صوت المكالمة. تُحفظ الملخصات المكتوبة، وتتوفر النصوص عند تفعيل التفريغ." },
  website: { id: "C22", state: "verified", source: "site-reader.ts",
    en: "Reads your website to suggest answers for your review.", ar: "يقرأ موقعك ويقترح إجابات لتراجعها." },
  disclosure: { id: "C23", state: "verified", source: "greeting rules",
    en: "At the start of each call, Hajib says it is an AI assistant.", ar: "في بداية كل مكالمة، يعرّف حاجب نفسه بأنه مساعد يعمل بالذكاء الاصطناعي." },
  emergency: { id: "C25", state: "verified", source: "agent rules",
    en: "Not an emergency line. Callers with an emergency are told to hang up and call 911.", ar: "ليس خط طوارئ. يُطلب من المتصل في حالة الطوارئ إنهاء المكالمة والاتصال بـ 911." },
  demo: { id: "C21b", state: "verified", source: "api/demo-call: 2 minutes a call, 3 a day per visitor, 300 a day site-wide",
    en: "Up to 2 minutes per demo, 3 demos per day. Please use made-up details. Call audio is not recorded.",
    ar: "حتى دقيقتين لكل مكالمة تجريبية، و٣ مكالمات تجريبية يوميًا. استخدم بيانات غير حقيقية. لا يُسجَّل صوت المكالمة." },
  // Not to be marketed.
  texting: { id: "C20", state: "held", source: "owner hold", en: "Texting callers", ar: "الرسائل النصية" },
  hipaa: { id: "C24", state: "unknown", source: "no BAA", en: "Not HIPAA compliant.", ar: "غير متوافق مع HIPAA." },
  otherLanguages: { id: "C10", state: "unknown", source: "not tested", en: "Other languages", ar: "لغات أخرى" },
  customers: { id: "C26", state: "unknown", source: "no approved stories", en: "Customer stories", ar: "قصص العملاء" },
} satisfies Record<string, Claim>;

export const SUPPORT_EMAIL = "support@hajib.ai";
export const COMPANY = { en: "Hajib LLC, Indianapolis, Indiana", ar: "Hajib LLC، إنديانابوليس، إنديانا" };

export const PLAN_NAMES = { en: ["Lite", "Starter", "Growth", "Pro"], ar: ["البداية", "الأساسية", "النمو", "الاحترافية"] } as const;
export const planRows = (locale: "en" | "ar") =>
  PLANS.map((p, i) => ({ key: p.key, name: PLAN_NAMES[locale][i], price: dollars(p.priceCents), calls: p.calls }));
