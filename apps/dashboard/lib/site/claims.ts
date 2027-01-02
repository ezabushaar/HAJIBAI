// Marketing claims manifest (brief section 12). Every fact the public site states about the
// product lives here with its state and source, in English and Arabic, so pages read one copy and
// nothing drifts. Pages render only "verified" or "conditional" claims; "held" and "unknown" are
// listed so nobody markets them by mistake. Reviewed against code and production data Jan 1, 2027.
import { PLANS, dollars } from "@/lib/core/plans";

export type ClaimState = "verified" | "conditional" | "held" | "unknown";
export type Claim = { id: string; state: ClaimState; source: string; en: string; ar: string };

export const CLAIMS = {
  trial: { id: "C05", state: "verified", source: "migration 0006: trial_call_limit 50, trial_ends_at +14 days",
    en: "14 days or 50 calls, whichever comes first. No card.", ar: "١٤ يومًا أو ٥٠ مكالمة، أيهما أسبق. بدون بطاقة." },
  keepNumber: { id: "C06", state: "verified", source: "phone setup: forwarding to a Hajib local number; no porting",
    en: "Keep your number. Forward it to Hajib when you are ready.", ar: "احتفظ برقمك، وحوّله إلى حاجب حين تكون جاهزًا." },
  bilingual: { id: "C07", state: "verified", source: "every voice speaks both; tested on a live line",
    en: "English and Arabic in the same call.", ar: "العربية والإنجليزية في المكالمة نفسها." },
  voices: { id: "C08", state: "verified", source: "lib/core/voices.ts, public/voices/manifest.json (36 samples)",
    en: "18 voices, each with an English and an Arabic sample.", ar: "١٨ صوتًا، لكل صوت عينة بالعربية وأخرى بالإنجليزية." },
  counting: { id: "C02", state: "verified", source: "private.compute_usage, migration 0068",
    en: "A month counts the larger of two numbers: calls answered, or total minutes divided by 3. Calls under 10 seconds are free.",
    ar: "يُحسب الشهر بالأكبر من رقمين: عدد المكالمات، أو مجموع الدقائق مقسومًا على ٣. المكالمات الأقصر من ١٠ ثوانٍ مجانية." },
  atLimit: { id: "C04", state: "verified", source: "usage_settings.at_limit default 'limited'",
    en: "If you use up your calls, Hajib keeps picking up and takes messages until your next month. No surprise bill.",
    ar: "إذا انتهت مكالماتك، يستمر حاجب في الرد ويأخذ الرسائل حتى شهرك التالي. بدون فاتورة مفاجئة." },
  calendar: { id: "C11", state: "conditional", source: "api/calendar google + microsoft; Google tested live",
    en: "Books into Google Calendar or Microsoft Outlook once you connect it. Without a calendar, it takes the request for your team.",
    ar: "يحجز في تقويم جوجل أو أوتلوك بعد ربطه. بدون تقويم، يأخذ الطلب ويرسله لفريقك." },
  crm: { id: "C12", state: "conditional", source: "lib/core/crm-sync.ts hubspot, gohighlevel",
    en: "Sends callers and call notes to HubSpot or GoHighLevel.", ar: "يرسل المتصلين وملاحظات المكالمات إلى HubSpot أو GoHighLevel." },
  webhook: { id: "C13", state: "conditional", source: "per-call webhook",
    en: "Sends each finished call to Zapier or Make.", ar: "يرسل كل مكالمة منتهية إلى Zapier أو Make." },
  mcp: { id: "C14", state: "verified", source: "api/mcp, MCP 1.1; tested with Claude",
    en: "Ask Claude about your calls, or update answers, greeting and hours by chat.", ar: "اسأل Claude عن مكالماتك، أو عدّل الإجابات والترحيب والمواعيد بالمحادثة." },
  transfer: { id: "C16", state: "verified", source: "lib/core/transfer.ts",
    en: "Transfers to your team with who is calling and why. If no one picks up, it takes a message.",
    ar: "يحوّل لفريقك ويخبرهم من المتصل ولماذا. وإن لم يرد أحد، يأخذ رسالة." },
  notes: { id: "C17", state: "verified", source: "call-email.ts, notify.ts",
    en: "An email after each call, daily and weekly digests, and alerts for urgent calls.", ar: "بريد بعد كل مكالمة، وملخص يومي وأسبوعي، وتنبيه للمكالمات العاجلة." },
  transcripts: { id: "C18", state: "verified", source: "transcripts stored when transcription is on",
    en: "Transcripts in your dashboard. Audio is not recorded.", ar: "نص المكالمة في لوحة التحكم. الصوت لا يُسجَّل." },
  website: { id: "C22", state: "verified", source: "site-reader.ts",
    en: "Reads your website to draft answers. You approve each one.", ar: "يقرأ موقعك ليقترح إجابات، وأنت توافق على كل واحدة." },
  disclosure: { id: "C23", state: "verified", source: "greeting rules",
    en: "Every call starts with Hajib saying it is an AI.", ar: "تبدأ كل مكالمة بأن يقول حاجب إنه مساعد ذكي." },
  emergency: { id: "C25", state: "verified", source: "agent rules",
    en: "Not an emergency line. Callers with an emergency are told to hang up and call 911.", ar: "ليس خط طوارئ. يُطلب من المتصل في حالة الطوارئ إنهاء المكالمة والاتصال بـ 911." },
  demo: { id: "C21b", state: "verified", source: "api/demo-call: 2 minutes a call, 3 a day per visitor, 300 a day site-wide",
    en: "Two minutes a call, up to 3 demos a day. You are talking to a made-up business, so please don't share personal information. Call audio is not recorded.",
    ar: "دقيقتان لكل مكالمة، وحتى ٣ تجارب في اليوم. أنت تتحدث مع نشاط تجريبي، فلا تشارك معلومات شخصية. صوت المكالمة لا يُسجَّل." },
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
