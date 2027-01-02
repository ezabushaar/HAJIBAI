import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { Doorway } from "@/components/doorway";
import { TestCall } from "@/components/test-call";
import { INDUSTRIES } from "@/lib/industries";
import type { Locale } from "@/lib/landing-copy";
import type { PlanPrice } from "@/lib/server/stripe";
import { PLAN_FAQ } from "@/lib/plan-faq";
import { ApproveCard, CallPlayer, DoTabs, McpChat, PriceFinder } from "@/components/home-interactive";

// The public home, v3 "one call, start to finish" (design canvas, Jan 2027). Each section is a
// moment in one call, joined by a teal call line, and outcomes end on a receipt card. Every
// scripted call is labelled as a written example; the real call is TestCall in #demo. Only claims
// checked against the product are here (see the v3 claims review). Plans come from lib/core/plans.ts.
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-400";
const btn = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[16px] font-bold whitespace-nowrap transition-[transform,background-color] active:scale-[0.97] ${focus}`;
const primary = `${btn} bg-teal-400 text-[#04201B] hover:bg-teal-300`;

const ICON = {
  bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
  cal: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20",
  head: "M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z",
  plug: "M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  zap: "M13 2 3 14h9l-1 8 10-12h-9z",
  spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
};
function Icon({ d, className = "h-6 w-6", stroke = "currentColor" }: { d: string; className?: string; stroke?: string }) {
  return <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

const VOICES_EN = [["Sumayya", "Standard"], ["Hamza", "Standard"], ["Rakan", "Saudi"], ["Lulwa", "Saudi"], ["Fahad", "Saudi"], ["Maryam", "Saudi"], ["Salma", "Gulf"], ["Hadi", "Levantine"], ["Ghaida", "Syrian"]];
const VOICES_AR = [["سمية", "فصحى"], ["حمزة", "فصحى"], ["راكان", "سعودي"], ["لولوة", "سعودية"], ["فهد", "سعودي"], ["مريم", "سعودية"], ["سلمى", "خليجية"], ["هادي", "شامي"], ["غيداء", "سورية"]];
const CHAT_AI = ["Claude", "ChatGPT", "Mistral Le Chat", "Perplexity", "Grok", "Gemini Enterprise", "Microsoft Copilot Studio"];
const DEV_AI = ["Claude Code", "OpenAI Codex", "Gemini CLI", "GitHub Copilot in VS Code", "Cursor", "Windsurf", "Zed", "Goose"];
const TOOLS = ["Google Calendar", "HubSpot", "Zapier", "Make", "Claude"];

const COPY = {
  en: {
    nav: [["#what", "What it does"], ["#industries", "Industries"], ["#pricing", "Pricing"], ["#mcp", "Claude and MCP"], ["#how", "How it works"]],
    other: "العربية", signIn: "Sign in", start: "Try it free", menu: "Menu",
    kicker: "An AI receptionist for your business line",
    h1: "Your phone rings. Hajib answers.",
    lead: "It picks up in English or Arabic, answers from what you approved, books into Google Calendar, passes urgent calls to your team, and sends you a clean note after every call. Callers always hear that it is an AI.",
    cta1: "Try it free for 14 days", cta2: "Talk to it live",
    noCard: "No credit card. The live demo runs in your browser with a sample restaurant.",
    worksWith: "Works with the tools you already use",
    vmTitle: "A voicemail gives you a beep. Hajib gives you the whole story.",
    vmBody: "Most people never leave a message. The ones who do leave a number you can barely hear. When Hajib answers, the caller gets helped and you get a note you can act on.",
    vm: "Voicemail", vmText: "0:07 of static, then \"...call me back at 317 five five...\"", vmQ: "Who? What for? Urgent?",
    note: "Hajib's note", noteText: ["Sam Reed", ", (317) 555-0199. Water heater leaking, wants someone today."], noteFlag: "Marked urgent",
    followTitle: "Follow one call from the first ring to your inbox.", followSub: "Everything below is in every plan.",
    m1: "First ring", t1: "Never miss the conversation.", b1: "Hajib answers day and night, whenever your line forwards to it. When a call ends, you get the caller's name, number and what they need by email. Urgent and upset callers are flagged so they go to the top.",
    inbox: [["Sam Reed, (317) 555-0199", "Water heater leaking. Wants someone today.", "Urgent"], ["Layla Haddad", "Catering for 40 on Saturday. Asked for a callback.", "Message"], ["Unknown caller", "Asked about opening hours. Answered.", "Answered"]],
    m2: "During the call", t2: "Gets things done while the caller is still on the line.",
    m3: "When the caller switches language", t3: "Speak your customers' language. Both of them.",
    b3: "Callers can start in English and finish in Arabic, or the other way round. Hajib follows them in the same call. The whole dashboard works in Arabic too, right to left.",
    voicesT: "Arabic voices you can pick", voicesN: "Plus English voices. 18 voices in all.",
    m4: "While you watch", t4: "Stay informed and in control.",
    live: "Live call", liveOn: "On the line, 1:42", liveText: ["\"...and do you deliver to Carmel?\"", "\"Let me check. We deliver within five miles of the shop.\""], listen: "Listen in", take: "Take over",
    liveBody: "From your dashboard you can listen to a call as it happens, or take it over: Hajib tells the caller it is connecting them to the team and steps aside. Picture of the dashboard, not a working control.",
    transcribed: "Every call is transcribed in your dashboard. The audio itself is not recorded.",
    m5: "After the call", t5: "Lands where you already work.",
    ints: [["cal", "Bookings in your calendar", "Google Calendar, booked during the call."], ["users", "Callers in your CRM", "New callers and notes go to HubSpot."], ["zap", "Anything else, automated", "Send each call to a sheet, a chat or a ticket with Zapier or Make."], ["spark", "Ask your AI assistant", "Connect Claude and ask \"who called today?\" or update your hours by chat."]],
    seeMcp: "See what Claude can do with HAJIB",
    mcpTitle: "Run your receptionist by talking to Claude.",
    mcpBody: "HAJIB has its own MCP server, the standard way AI assistants connect to other apps. Add it to Claude, ChatGPT or another assistant that supports MCP, then ask in plain words: who called, what they asked, or change your hours and answers.",
    mcpSteps: ["Create a key in your dashboard. Choose read only, or read and change.", "Add HAJIB to your assistant as a custom connector.", "Ask. It reads your calls and, with a change key, updates your setup."],
    mcpNote: "Going live, phone numbers, transfers and billing stay in your dashboard. Every plan includes it. Developers get the same actions as a REST API.",
    aiTitle: "Works with AI assistants that support MCP.",
    aiBody: "MCP is an open standard, so HAJIB is not tied to one assistant. We have tested it with Claude. The others below support MCP connectors; setup steps and plans differ by app.",
    aiChat: "Chat assistants", aiDev: "For developers", tested: "Tested",
    aiFoot: "Some need a paid plan or an admin to turn connectors on, for example ChatGPT's developer mode. Microsoft's everyday Copilot app and Meta AI do not support MCP connectors today.",
    demoTitle: "Hear it for yourself.", demoBody: "A live AI call to a sample restaurant, in your browser. No sign-up. Ask it anything a customer would.", demoBtn: "Talk to Hajib now", demoMore: "Try it for a clinic instead",
    howTitle: "You set it up. Nothing reaches callers until you say go.",
    steps: [["Create your account", "Business name, your mobile, email and a password. No card."], ["Teach it your business", "Greeting, hours and your top questions. You approve every answer."], ["Call it yourself", "Talk to it in your browser and fix anything you don't like."], ["Go live", "Get a local number and forward your current line to it when you want Hajib to answer."]],
    step: "Step",
    indTitle: "What a call sounds like in your business.",
    priceTitle: "Pay by the call. Pick by how busy your phone is.",
    facts: [["Every plan has everything", "English and Arabic, booking, transfers, callbacks, live listen, transcripts, integrations, API and MCP."], ["How calls are counted", "Calls in and out share one allowance. Calls under 10 seconds are free. A long call counts as one call for every 3 minutes."], ["If you run out", "No surprise charges. Calls are still answered, and Hajib takes a message. Upgrade any time."], ["The free trial", "14 days or 50 calls, whichever comes first. No card. Pick a plan only if you want to keep it."]],
    faqTitle: "Questions owners ask.",
    faq: [
      ["Do callers know it is an AI?", "Yes. Every call starts with Hajib saying it is an AI assistant. You can change the greeting, but not remove that."],
      ["Can I keep my phone number?", "Yes. You get a new local number and forward your current line to it whenever you want Hajib to answer. Moving your existing number onto HAJIB is not available yet."],
      ["What happens when it does not know the answer?", "It says so, takes a message and puts the question in your dashboard so you can approve an answer for next time."],
      ["Is it an emergency line?", "No. Callers with an emergency are told to hang up and call 911. Hajib does not call for help."],
      ["Does it record calls?", "Calls are transcribed into your private dashboard. The audio is not recorded."],
      ["Does it give medical or legal advice?", "No. It shares only answers you approved, collects details and passes the call or message to your team."],
      ["Which AI assistants can connect?", "Any assistant that supports MCP connectors, such as Claude, ChatGPT, Mistral Le Chat, Perplexity, Grok, Gemini Enterprise and Microsoft Copilot Studio. We have tested Claude. Every plan includes it."],
    ],
    finalTitle: "Let the next call go to Hajib, not voicemail.",
    made: "HAJIB.AI is made by Hajib LLC, Indianapolis.", terms: "Terms", privacy: "Privacy",
  },
  ar: {
    nav: [["#what", "ماذا يفعل"], ["#industries", "القطاعات"], ["#pricing", "الأسعار"], ["#mcp", "Claude و MCP"], ["#how", "كيف يعمل"]],
    other: "English", signIn: "تسجيل الدخول", start: "جرّبه مجانًا", menu: "القائمة",
    kicker: "موظف استقبال بالذكاء الاصطناعي لخط عملك",
    h1: "يرنّ هاتفك. ويردّ حاجب.",
    lead: "يكلّم المتصل بالعربية أو الإنجليزية، ويجيب مما اعتمدته أنت، ويحجز المواعيد في تقويم جوجل، ويحوّل المكالمات المهمة لفريقك، ثم يرسل لك ملخصًا واضحًا. ويعرف المتصل من أول جملة أنه يكلّم مساعدًا ذكيًا.",
    cta1: "جرّبه مجانًا ١٤ يومًا", cta2: "كلّمه الآن",
    noCard: "بدون بطاقة ائتمان. المكالمة التجريبية من متصفحك مع مطعم تجريبي.",
    worksWith: "يعمل مع الأدوات التي تستخدمها",
    vmTitle: "لغتان في مكالمة واحدة، بدون أن يضغط المتصل أي زر.",
    vmBody: "كثير من عملائك يبدأ بالإنجليزية ثم يرتاح بالعربية، أو العكس. حاجب يلحقه في نفس المكالمة، والملخص يصلك باللغة التي تقرأ بها. ولوحة التحكم كاملة بالعربية ومن اليمين إلى اليسار.",
    vm: "", vmText: "", vmQ: "",
    note: "الملخص الذي يصلك", noteText: ["", "سأل عن موعد الجمعة ثم عن الموقف. بدأ بالإنجليزية وأكمل بالعربية. أُجيب عن السؤالين."], noteFlag: "",
    followTitle: "تابع مكالمة واحدة من أول رنّة حتى تصل إلى بريدك.", followSub: "كل ما يلي موجود في كل الخطط.",
    m1: "أول رنّة", t1: "لا تفوتك محادثة.", b1: "يردّ حاجب ليلًا ونهارًا متى ما حوّلت خطك إليه. وعند انتهاء المكالمة يصلك بالبريد اسم المتصل ورقمه وما يحتاجه. المكالمات العاجلة والمتصلون المنزعجون يظهرون أولًا.",
    inbox: [["سامي رضا", "تسريب من سخّان الماء. يريد أحدًا اليوم.", "عاجل"], ["ليلى حداد", "ضيافة لـ٤٠ شخصًا يوم السبت. طلبت معاودة الاتصال.", "رسالة"], ["رقم غير معروف", "سأل عن ساعات العمل. أُجيب.", "أُجيب"]],
    m2: "أثناء المكالمة", t2: "ينجز الطلب والمتصل ما زال على الخط.",
    m3: "حين يغيّر المتصل اللغة", t3: "تكلّم بلغة عملائك. باللغتين.",
    b3: "يبدأ المتصل بالإنجليزية ويكمل بالعربية، أو العكس، وحاجب يلحقه في نفس المكالمة. ولوحة التحكم كاملة بالعربية من اليمين إلى اليسار.",
    voicesT: "أصوات عربية تختار منها", voicesN: "وأصوات إنجليزية أيضًا، ١٨ صوتًا بالمجموع.",
    m4: "وأنت تتابع", t4: "أنت تعرف كل شيء، والقرار بيدك.",
    live: "مكالمة جارية", liveOn: "على الخط، 1:42", liveText: ["\"...وهل عندكم توصيل إلى كارمل؟\"", "\"لحظة أتأكد. نوصّل ضمن ٨ كم من المحل.\""], listen: "استمع", take: "تولَّ المكالمة",
    liveBody: "من لوحة التحكم تستمع لمكالمة جارية، أو تتولاها بنفسك: يخبر حاجب المتصل أنه سيوصله بالفريق ثم ينسحب. صورة للوحة التحكم، وليست زرًا يعمل.",
    transcribed: "كل مكالمة تُكتب نصًا في لوحتك، ولا يُسجَّل الصوت.",
    m5: "بعد المكالمة", t5: "يصل إلى حيث تعمل.",
    ints: [["cal", "الحجوزات في تقويمك", "تقويم جوجل، يُحجز أثناء المكالمة."], ["users", "المتصلون في نظام عملائك", "المتصلون الجدد والملاحظات تذهب إلى HubSpot."], ["zap", "وأي شيء آخر تلقائيًا", "أرسل كل مكالمة إلى جدول أو محادثة أو تذكرة عبر Zapier أو Make."], ["spark", "اسأل مساعدك الذكي", "اربط Claude واسأله \"من اتصل اليوم؟\" أو غيّر ساعاتك بالمحادثة."]],
    seeMcp: "شاهد ما يفعله Claude مع حاجب",
    mcpTitle: "أدِر موظف الاستقبال بالحديث مع Claude.",
    mcpBody: "لحاجب خادم MCP خاص به، وهو الطريقة المعتمدة لربط مساعدات الذكاء الاصطناعي بالتطبيقات. أضفه إلى Claude أو ChatGPT أو أي مساعد يدعم MCP، ثم اسأل بكلام عادي: من اتصل، وماذا سألوا، أو غيّر ساعاتك وإجاباتك.",
    mcpSteps: ["أنشئ مفتاحًا من لوحة التحكم: للقراءة فقط، أو للقراءة والتعديل.", "أضف حاجب إلى مساعدك كموصل مخصص.", "اسأل. يقرأ مكالماتك، ومع مفتاح التعديل يحدّث إعداداتك."],
    mcpNote: "التشغيل والأرقام والتحويل والفواتير تبقى في لوحة التحكم. موجود في كل الخطط، وللمطورين نفس الإجراءات عبر REST API.",
    aiTitle: "يعمل مع مساعدات الذكاء الاصطناعي التي تدعم MCP.",
    aiBody: "MCP معيار مفتوح، فحاجب غير مربوط بمساعد واحد. جرّبناه مع Claude. والبقية أدناه تدعم موصلات MCP، وتختلف خطوات الإعداد والخطط من تطبيق لآخر.",
    aiChat: "مساعدات المحادثة", aiDev: "للمطورين", tested: "مُجرَّب",
    aiFoot: "بعضها يحتاج خطة مدفوعة أو مشرفًا يفعّل الموصلات، مثل وضع المطور في ChatGPT. تطبيق Copilot العادي من مايكروسوفت و Meta AI لا يدعمان موصلات MCP حاليًا.",
    demoTitle: "اسمعه بنفسك.", demoBody: "مكالمة حقيقية مع مطعم تجريبي من متصفحك. بدون تسجيل. اسأله أي شيء يسأله الزبون.", demoBtn: "كلّم حاجب الآن", demoMore: "جرّبه مع عيادة",
    howTitle: "تجهّزه بنفسك، ولا يصل شيء إلى المتصلين قبل أن تقول: ابدأ.",
    steps: [["أنشئ حسابك", "اسم النشاط وجوالك وبريدك وكلمة مرور. بدون بطاقة."], ["عرّفه بنشاطك", "الترحيب والمواعيد وأكثر الأسئلة. توافق على كل إجابة."], ["كلّمه بنفسك", "من المتصفح، وعدّل ما لا يعجبك."], ["شغّله", "خذ رقمًا محليًا وحوّل خطك الحالي إليه متى أردت."]],
    step: "الخطوة",
    indTitle: "كيف تبدو المكالمة في نشاطك.",
    priceTitle: "تدفع حسب المكالمات. اختر حسب انشغال هاتفك.",
    facts: [["كل الميزات في كل خطة", "العربية والإنجليزية، الحجز، التحويل، معاودة الاتصال، الاستماع المباشر، النصوص، الربط مع الأدوات و MCP."], ["كيف تُحسب المكالمات", "الواردة والصادرة من رصيد واحد. ما دون ١٠ ثوانٍ مجاني. والمكالمة الطويلة تُحسب مكالمة عن كل ٣ دقائق."], ["إذا نفد رصيدك", "بدون رسوم مفاجئة. يستمر الرد، ويأخذ حاجب رسالة. وترقّي خطتك متى شئت."], ["التجربة المجانية", "١٤ يومًا أو ٥٠ مكالمة، أيهما أسبق. بدون بطاقة."]],
    faqTitle: "أسئلة يطرحها أصحاب الأعمال.",
    faq: [
      ["هل يعرف المتصل أنه يكلّم ذكاءً اصطناعيًا؟", "نعم. تبدأ كل مكالمة بأن يقول حاجب إنه مساعد ذكي. تستطيع تغيير الترحيب، لكن لا تستطيع حذف هذه الجملة."],
      ["هل أحتفظ برقمي؟", "نعم. تحصل على رقم محلي جديد وتحوّل خطك الحالي إليه متى أردت. نقل رقمك نفسه إلى حاجب غير متاح بعد."],
      ["ماذا يحدث إذا لم يعرف الإجابة؟", "يقول ذلك، ويأخذ رسالة، ويضع السؤال في لوحتك لتعتمد إجابته للمرة القادمة."],
      ["هل هو خط طوارئ؟", "لا. يُطلب من المتصل في حالة الطوارئ إنهاء المكالمة والاتصال بـ 911. حاجب لا يطلب المساعدة بنفسه."],
      ["هل تُسجَّل المكالمات؟", "تُكتب المكالمات نصًا في لوحتك الخاصة. الصوت لا يُسجَّل."],
      ["هل يقدّم نصائح طبية أو قانونية؟", "لا. يشارك فقط الإجابات التي اعتمدتها، ويجمع البيانات ويحوّل المكالمة أو الرسالة لفريقك."],
      ["أي مساعدات ذكية يمكن ربطها؟", "أي مساعد يدعم موصلات MCP، مثل Claude و ChatGPT و Mistral Le Chat و Perplexity و Grok و Gemini Enterprise و Microsoft Copilot Studio. جرّبنا Claude. موجود في كل الخطط."],
    ],
    finalTitle: "المكالمة القادمة لحاجب، لا للبريد الصوتي.",
    made: "حاجب من شركة Hajib LLC، إنديانابوليس.", terms: "الشروط", privacy: "الخصوصية",
  },
};

function Moment({ label, title, icon, id, last, children }: { label: string; title: string; icon: string; id: string; last?: boolean; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="relative">
      <span aria-hidden className={`absolute -start-[34px] top-1.5 h-[18px] w-[18px] rounded-full border-2 border-teal-400 sm:-start-[58px] ${last ? "bg-teal-400" : "bg-ink"}`} />
      <p className="text-sm font-semibold text-teal-300">{label}</p>
      <span aria-hidden className="mt-3.5 inline-flex h-12 w-12 items-center justify-center rounded-[14px] bg-teal-400/[0.14] text-teal-300"><Icon d={icon} /></span>
      <h3 id={id} className="mt-2 max-w-3xl text-[clamp(1.9rem,3.2vw,2.5rem)] font-bold leading-[1.1] tracking-[-0.03em]">{title}</h3>
      {children}
    </section>
  );
}

export function Landing({ locale }: { locale: Locale; price?: PlanPrice | null }) {
  const t = COPY[locale];
  const ar = locale === "ar";
  const base = ar ? "/ar" : "";
  const wrap = "mx-auto w-full max-w-[1240px] px-5 sm:px-6";
  const disp = ar ? "font-display-ar font-bold" : "font-extrabold tracking-[-0.04em]";
  const h2 = `${disp} text-[clamp(2rem,4vw,3.25rem)] ${ar ? "leading-[1.3]" : "leading-[1.02]"}`;
  const body = ar ? "leading-[1.9]" : "leading-relaxed";
  const voices = ar ? VOICES_AR : VOICES_EN;

  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="bg-ink text-[#F2F5F4]">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-ink/90 backdrop-blur-xl">
        <div className={`${wrap} flex h-[68px] items-center gap-3 sm:gap-6`}>
          <Link href={base || "/"} className={`flex shrink-0 items-center gap-2.5 rounded p-1 ${focus}`} aria-label="HAJIB.AI">
            <Doorway size={24} />
            <Wordmark className="h-[16px] w-auto text-white" />
          </Link>
          <nav aria-label={t.menu} className="hidden items-center gap-5 text-[15px] lg:flex">
            {t.nav.map(([href, text]) => <a key={href} href={href} className={`rounded text-[#C9D6D3] hover:text-white ${focus}`}>{text}</a>)}
          </nav>
          <div className="flex-1" />
          <Link href={ar ? "/" : "/ar"} lang={ar ? "en" : "ar"} className={`hidden rounded text-[15px] text-[#C9D6D3] hover:text-white sm:inline ${focus}`}>{t.other}</Link>
          <Link href="/login" className={`hidden rounded text-[15px] text-[#C9D6D3] hover:text-white lg:inline ${focus}`}>{t.signIn}</Link>
          <Link href="/signup" className={`inline-flex h-11 items-center whitespace-nowrap rounded-full bg-teal-400 px-4 text-[15px] font-bold text-[#04201B] hover:bg-teal-300 sm:px-5 ${focus}`}>{t.start}</Link>
          <details className="relative lg:hidden">
            <summary aria-label={t.menu} className={`flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-xl border border-white/15 [&::-webkit-details-marker]:hidden ${focus}`}>
              <Icon d="M4 7h16M4 12h16M4 17h16" className="h-5 w-5" />
            </summary>
            <nav aria-label={t.menu} className="absolute end-0 top-14 flex w-64 flex-col rounded-2xl border border-white/10 bg-ink-2 p-2 shadow-2xl">
              {t.nav.map(([href, text]) => <a key={href} href={href} className={`rounded-xl px-4 py-3 text-[17px] hover:bg-white/5 ${focus}`}>{text}</a>)}
              <Link href={ar ? "/" : "/ar"} lang={ar ? "en" : "ar"} className={`rounded-xl px-4 py-3 text-[17px] hover:bg-white/5 ${focus}`}>{t.other}</Link>
              <Link href="/login" className={`rounded-xl px-4 py-3 text-[17px] hover:bg-white/5 ${focus}`}>{t.signIn}</Link>
            </nav>
          </details>
        </div>
      </header>

      <main>
        <section className={`${wrap} grid items-center gap-12 pb-14 pt-14 sm:pt-[72px] lg:grid-cols-[1fr_1.05fr]`}>
          <div>
            <p className="text-base text-[#9FB2AF]">{t.kicker}</p>
            <h1 className={`mt-5 ${disp} text-[clamp(2.9rem,7vw,5.25rem)] ${ar ? "leading-[1.2]" : "leading-[0.96] tracking-[-0.045em]"}`}>{t.h1}</h1>
            <p className={`mt-6 max-w-[540px] text-lg text-[#C9D6D3] sm:text-xl ${body}`}>{t.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className={`${primary} min-h-14 px-7 text-[17px]`}>{t.cta1}</Link>
              <a href="#demo" className={`${btn} min-h-14 border border-white/20 px-6 text-[17px] text-white hover:bg-white/5`}><Icon d={ICON.mic} className="h-[18px] w-[18px]" />{t.cta2}</a>
            </div>
            <p className="mt-4 text-sm text-[#9FB2AF]">{t.noCard}</p>
          </div>
          <CallPlayer locale={locale} />
        </section>

        <section aria-label={t.worksWith} className={`${wrap} pb-14`}>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/[0.08] pt-7">
            <span className="me-2 text-[15px] text-[#9FB2AF]">{t.worksWith}</span>
            {TOOLS.map((n) => <span key={n} dir="ltr" className="inline-flex h-11 items-center rounded-xl border border-white/15 bg-white/[0.04] px-5 text-[15px] font-semibold text-[#E3EAE8]">{n}</span>)}
          </div>
        </section>

        <section className="bg-[#F4EEE3] text-ink">
          <div className={`${wrap} grid items-center gap-12 py-16 lg:grid-cols-2`}>
            <div>
              <h2 className={`${disp} text-[clamp(1.9rem,3.4vw,2.75rem)] ${ar ? "leading-[1.35]" : "leading-[1.05]"}`}>{t.vmTitle}</h2>
              <p className={`mt-4 text-lg text-[#4A4338] ${body}`}>{t.vmBody}</p>
            </div>
            {ar ? (
              <div className="flex flex-col gap-3">
                <p lang="en" dir="ltr" className="self-end rounded-[18px] bg-[#EFE7D8] px-4 py-3 text-[17px]">&quot;Hi, what time is Jumu&apos;ah this Friday?&quot;</p>
                <p lang="en" dir="ltr" className="self-start rounded-[18px] bg-ink px-4 py-3 text-[17px] text-teal-100">&quot;Jumu&apos;ah is at 1:30 PM.&quot;</p>
                <p className="self-end rounded-[18px] bg-[#EFE7D8] px-4 py-3 text-[19px] font-semibold">&quot;طيب، وهل في موقف للسيارات؟&quot;</p>
                <p className="self-start rounded-[18px] bg-ink px-4 py-3 text-[19px] text-teal-100">&quot;نعم، الموقف خلف المسجد ومجاني.&quot;</p>
                <div className="hj-receipt mt-1.5 rounded-t-2xl bg-[#FBF8F2] px-4 py-3.5 shadow-[0_1px_0_#D9CDB8]"><span className="text-[13px] font-semibold text-teal-700">{t.note}</span><p className="mt-1 text-base leading-[1.8]">{t.noteText[1]}</p></div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-[18px] border border-[#D9CDB8] bg-[#EFE7D8] p-5"><p className="text-[13px] font-semibold text-[#5A5247]">{t.vm}</p><p className="mt-2.5 text-[15px] leading-relaxed text-[#4A4338]">{t.vmText}</p><p className="mt-3 text-[13px] text-[#5A5247]">{t.vmQ}</p></div>
                <div className="hj-receipt rounded-t-[18px] bg-[#FBF8F2] p-5 shadow-[0_1px_0_#D9CDB8]"><p className="text-[13px] font-semibold text-teal-700">{t.note}</p><p className="mt-2.5 text-[15px] leading-relaxed"><b>{t.noteText[0]}</b>{t.noteText[1]}</p><p className="mt-3 text-[13px] font-semibold text-[#9A4A00]">{t.noteFlag}</p></div>
              </div>
            )}
          </div>
          {ar && (
            <div className={`${wrap} pb-16`}>
              <p className="text-[15px] font-semibold text-[#5A5247]">{t.voicesT}</p>
              <div className="mt-3 flex flex-wrap gap-2">{voices.map(([n, k]) => <span key={n} className="inline-flex items-baseline gap-1.5 rounded-full border border-[#D9CDB8] bg-[#FBF8F2] px-3.5 py-2 text-[15px]"><b>{n}</b><span className="text-[#5A5247]">{k}</span></span>)}</div>
              <p className="mt-3 text-[15px] text-[#5A5247]">{t.voicesN}</p>
            </div>
          )}
        </section>

        <div id="what" className={`${wrap} scroll-mt-20 pb-6 pt-24`}>
          <h2 className={`max-w-[820px] ${h2}`}>{t.followTitle}</h2>
          <p className="mt-4 text-lg text-[#C9D6D3]">{t.followSub}</p>
        </div>

        <div className={`${wrap} pb-10 pt-6`}>
          <div className="flex flex-col gap-24 border-s-2 border-teal-400/45 ps-6 sm:ps-12">
            <Moment id="m1" label={t.m1} title={t.t1} icon={ICON.bell}>
              <div className="mt-5 grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
                <p className={`text-[17px] text-[#C9D6D3] ${body}`}>{t.b1}</p>
                <div className="flex flex-col gap-3">
                  {t.inbox.map(([who, what, tag], i) => (
                    <div key={who} className={`flex items-center gap-3.5 rounded-2xl px-4 py-4 ${i === 0 ? "bg-[#FBF8F2] text-ink" : "bg-[#13292E]"}`}>
                      <span className={`h-2.5 w-2.5 flex-none rounded-full ${i === 0 ? "bg-[#F2A33A]" : i === 1 ? "bg-teal-400" : "bg-[#5E7773]"}`} />
                      <div className="min-w-0 flex-1"><b dir="auto" className="block text-[15px]">{who}</b><span className="mt-0.5 block text-sm leading-snug opacity-85">{what}</span></div>
                      <span className="flex-none text-xs font-semibold opacity-80">{tag}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Moment>
            <Moment id="m2" label={t.m2} title={t.t2} icon={ICON.cal}>
              <DoTabs locale={locale} />
            </Moment>
            {!ar && (
              <Moment id="m3" label={t.m3} title={t.t3} icon={ICON.globe}>
                <div className="mt-7 flex flex-col gap-1.5">
                  <p className="text-[clamp(2.4rem,5vw,4rem)] font-bold leading-[1.1] tracking-[-0.04em]">&quot;What time is Jumu&apos;ah?&quot;</p>
                  <p lang="ar" dir="rtl" className="font-display-ar text-[clamp(2.2rem,5vw,4rem)] font-bold leading-[1.3] text-teal-300">&quot;وهل في موقف للسيارات؟&quot;</p>
                </div>
                <div className="mt-7 grid gap-10 lg:grid-cols-2">
                  <p className="text-[17px] leading-relaxed text-[#C9D6D3]">{t.b3}</p>
                  <div>
                    <p className="text-sm font-semibold text-[#9FB2AF]">{t.voicesT}</p>
                    <div className="mt-3 flex flex-wrap gap-2">{voices.map(([n, k]) => <span key={n} className="inline-flex items-baseline gap-1.5 rounded-full border border-white/15 px-3 py-2 text-sm"><b>{n}</b><span className="text-[#9FB2AF]">{k}</span></span>)}</div>
                    <p className="mt-3 text-sm text-[#9FB2AF]">{t.voicesN}</p>
                  </div>
                </div>
              </Moment>
            )}
            <Moment id="m4" label={t.m4} title={t.t4} icon={ICON.head}>
              <div className="mt-6 grid gap-5 lg:grid-cols-2">
                <div className="rounded-3xl border border-white/[0.08] bg-ink-2 p-6">
                  <div className="flex items-center justify-between gap-3"><b>{t.live}</b><span className="inline-flex items-center gap-1.5 text-[13px] text-teal-200"><span className="h-2 w-2 rounded-full bg-teal-400" />{t.liveOn}</span></div>
                  <p dir="auto" className="mt-4 text-[15px] leading-relaxed text-[#C9D6D3]">{t.liveText[0]}<br />{t.liveText[1]}</p>
                  <div className="mt-4 flex flex-wrap gap-2.5" aria-hidden>
                    <span className="inline-flex h-11 items-center rounded-full border border-white/20 px-5 font-semibold">{t.listen}</span>
                    <span className="inline-flex h-11 items-center rounded-full bg-[#F2ECE1] px-5 font-bold text-ink">{t.take}</span>
                  </div>
                  <p className="mt-3.5 text-sm leading-relaxed text-[#9FB2AF]">{t.liveBody}</p>
                </div>
                <ApproveCard locale={locale} />
              </div>
              <p className="mt-5 text-[15px] text-[#9FB2AF]">{t.transcribed}</p>
            </Moment>
            <Moment id="m5" label={t.m5} title={t.t5} icon={ICON.plug} last>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {t.ints.map(([ic, a, b], i) => (
                  <div key={a} className={`border-t-2 p-5 ${i === 0 ? "border-teal-400" : "border-white/20"}`}>
                    <span className="text-teal-300"><Icon d={ICON[ic as keyof typeof ICON]} className="h-[22px] w-[22px]" /></span>
                    <b className="mt-3 block text-[17px]">{a}</b>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#C9D6D3]">{b}</p>
                  </div>
                ))}
              </div>
              <a href="#mcp" className={`mt-5 inline-flex items-center gap-2 rounded font-semibold text-teal-300 ${focus}`}>{t.seeMcp}<Icon d={ar ? "M19 12H5M11 6l-6 6 6 6" : "M5 12h14M13 6l6 6-6 6"} className="h-[18px] w-[18px]" /></a>
            </Moment>
          </div>
        </div>

        <section id="mcp" className="mt-16 scroll-mt-20 bg-[#F4EEE3] text-ink">
          <div className={`${wrap} grid items-start gap-14 py-24 lg:grid-cols-[0.85fr_1.15fr]`}>
            <div>
              <span aria-hidden className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-ink text-teal-400"><Icon d={ICON.spark} className="h-7 w-7" /></span>
              <h2 className={`mt-5 ${h2}`}>{t.mcpTitle}</h2>
              <p className={`mt-4 text-lg text-[#3D4547] ${body}`}>{t.mcpBody}</p>
              <ol className="mt-7 flex flex-col gap-3.5">
                {t.mcpSteps.map((s, i) => (
                  <li key={s} className="flex items-start gap-3.5"><span className="inline-flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{(i + 1).toLocaleString(ar ? "ar-EG" : "en-US")}</span><span className="pt-1 text-base leading-relaxed">{s}</span></li>
                ))}
              </ol>
              <p className="mt-6 text-[15px] leading-relaxed text-[#5A5247]">{t.mcpNote}</p>
            </div>
            <McpChat locale={locale} />
          </div>
          <div className={`${wrap} pb-24`}>
            <div className="border-t border-[#D9CDB8] pt-10">
              <h3 className={`${disp} text-[clamp(1.6rem,2.6vw,2rem)] leading-[1.2]`}>{t.aiTitle}</h3>
              <p className={`mt-2.5 max-w-3xl text-base text-[#3D4547] ${body}`}>{t.aiBody}</p>
              <div className="mt-6 grid gap-8 lg:grid-cols-2">
                <div><p className="mb-3 font-bold">{t.aiChat}</p><div className="flex flex-wrap gap-2" dir="ltr">
                  {CHAT_AI.map((n, i) => i === 0
                    ? <span key={n} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white">{n}<span className="rounded-full bg-teal-400 px-2 py-0.5 text-xs font-bold text-[#04201B]">{t.tested}</span></span>
                    : <span key={n} className="inline-flex h-10 items-center rounded-full border border-[#D9CDB8] bg-white px-4 text-sm font-semibold">{n}</span>)}
                </div></div>
                <div><p className="mb-3 font-bold">{t.aiDev}</p><div className="flex flex-wrap gap-2" dir="ltr">
                  {DEV_AI.map((n) => <span key={n} className="inline-flex h-10 items-center rounded-full border border-[#D9CDB8] bg-white px-4 text-sm font-semibold">{n}</span>)}
                </div></div>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-[#5A5247]">{t.aiFoot}</p>
            </div>
          </div>
        </section>

        <section id="demo" className={`${wrap} scroll-mt-20 py-20`}>
          <div className="grid items-center gap-8 rounded-[28px] border border-white/10 bg-ink-2 p-7 sm:p-10 lg:grid-cols-[auto_1fr]">
            <Doorway size={96} bar="#0A1A1F" />
            <div>
              <h2 className={`${disp} text-[clamp(1.8rem,3vw,2.5rem)] leading-[1.15]`}>{t.demoTitle}</h2>
              <p className={`mt-3 max-w-xl text-[17px] text-[#C9D6D3] ${body}`}>{t.demoBody}</p>
              <div className="mt-5"><TestCall tone="dark" locale={locale} demo="restaurants" label={t.demoBtn} /></div>
              <Link href={`${base}/for/clinics#demo`} className={`mt-4 inline-flex min-h-11 items-center rounded text-[15px] text-teal-300 underline-offset-4 hover:underline ${focus}`}>{t.demoMore}</Link>
            </div>
          </div>
        </section>

        <section id="how" className="scroll-mt-20 border-t border-white/[0.06]">
          <div className={`${wrap} py-24`}>
            <h2 className={`max-w-4xl ${h2}`}>{t.howTitle}</h2>
            <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {t.steps.map(([a, b], i) => (
                <li key={a} className="border-t-2 border-white/20 pt-4">
                  <span className="text-sm font-bold text-teal-300">{t.step} {(i + 1).toLocaleString(ar ? "ar-EG" : "en-US")}</span>
                  <b className="mt-1.5 block text-xl">{a}</b>
                  <p className={`mt-2 text-[15px] text-[#C9D6D3] ${body}`}>{b}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="industries" className={`${wrap} scroll-mt-20 pb-24`}>
          <h2 className={`max-w-4xl ${h2}`}>{t.indTitle}</h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {INDUSTRIES.map((ind) => (
              <Link key={ind.slug} href={`${base}/for/${ind.slug}`} className={`group flex flex-col gap-2.5 rounded-[18px] border border-white/[0.08] bg-ink-2 p-5 transition-colors hover:border-teal-400/50 ${focus}`}>
                <span aria-hidden className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl bg-teal-400/[0.14] text-teal-300"><Icon d={ind.icon} className="h-[22px] w-[22px]" /></span>
                <b className="text-lg">{ind[locale].name}</b>
                <span className="text-sm leading-relaxed text-[#9FB2AF]">{ind[locale].does[0][0]}</span>
              </Link>
            ))}
          </div>
        </section>

        <section id="pricing" className="scroll-mt-20 border-t border-white/[0.06] bg-[#0B1E22]">
          <div className={`${wrap} py-24`}>
            <h2 className={`max-w-4xl ${h2}`}>{t.priceTitle}</h2>
            <PriceFinder locale={locale} />
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {t.facts.map(([a, b]) => <div key={a}><b className="text-base">{a}</b><p className={`mt-2 text-[15px] text-[#9FB2AF] ${body}`}>{b}</p></div>)}
            </div>
          </div>
        </section>

        <section className={`${wrap} grid gap-12 py-24 lg:grid-cols-[0.8fr_1.2fr]`}>
          <h2 className={h2}>{t.faqTitle}</h2>
          <div>
            {[...t.faq, ...PLAN_FAQ[locale]].map(([q, a]) => (
              <details key={q} className="hj-faq border-b border-white/10">
                <summary className={`flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden ${focus}`}>
                  {q}<span aria-hidden className="hj-plus text-2xl font-light text-teal-300 transition-transform">+</span>
                </summary>
                <p className={`pb-5 text-base text-[#C9D6D3] ${body}`}>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-teal-400 text-[#04201B]">
          <div className={`${wrap} flex flex-col items-start justify-between gap-6 py-16 sm:flex-row sm:items-center`}>
            <h2 className={`max-w-[720px] ${h2}`}>{t.finalTitle}</h2>
            <Link href="/signup" className={`${btn} min-h-14 bg-ink px-8 text-[17px] text-white hover:bg-ink-2`}>{t.cta1}</Link>
          </div>
        </section>
      </main>

      <footer className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-12 text-sm text-[#9FB2AF]`}>
        <span className="flex items-center gap-2"><Doorway size={16} />{t.made}</span>
        <span className="flex gap-4">
          <Link href="/legal/terms" className={`inline-flex min-h-11 items-center rounded hover:text-white ${focus}`}>{t.terms}</Link>
          <Link href="/legal/privacy" className={`inline-flex min-h-11 items-center rounded hover:text-white ${focus}`}>{t.privacy}</Link>
          <Link href={ar ? "/" : "/ar"} lang={ar ? "en" : "ar"} className={`inline-flex min-h-11 items-center rounded hover:text-white ${focus}`}>{t.other}</Link>
        </span>
      </footer>
    </div>
  );
}
