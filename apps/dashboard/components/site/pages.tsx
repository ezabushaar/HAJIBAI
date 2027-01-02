import Image from "next/image";
import Link from "next/link";
import { INDUSTRY_ICON, INDUSTRY_PHOTO, PageHero, Photo, Shot, SiteEnd } from "@/components/site/kit";
import manifest from "@/public/voices/manifest.json";
import { DemoPicker } from "@/components/site/interactive";
import { SiteShell } from "@/components/site/shell";
import { Container, Crumbs, FAQ, Icon, LinkButton, Section, SectionIntro, TrustNotice, display, focus } from "@/components/site/ui";
import { VoiceLibrary, type VoiceRow } from "@/components/site/voices";
import { VOICES } from "@/lib/core/voices";
import { CLAIMS, COMPANY, SUPPORT_EMAIL } from "@/lib/site/claims";
import { INDUSTRY_NAMES, INDUSTRY_ORDER, localePath, type Locale } from "@/lib/site/nav";

// Smaller public pages: voices, integrations, MCP, developer docs, demo, industries index,
// about, contact and what's new. Facts come from lib/site/claims.ts and the voice catalog.

const signupHref = (l: Locale) => (l === "ar" ? "/ar/signup" : "/signup");

function Hero({ locale, title, lead, crumbs, children, art, actions = false }: { locale: Locale; title: string; lead: string; crumbs?: Array<[string, string?]>; children?: React.ReactNode; art?: React.ReactNode; actions?: boolean }) {
  return <PageHero locale={locale} title={title} lead={lead} crumbs={crumbs} art={art} actions={actions}>{children}</PageHero>;
}

// ---------------------------------------------------------------- voices
const ACCENT_AR: Record<string, string> = { American: "أمريكية", "Standard Arabic": "فصحى", Gulf: "خليجية", Saudi: "سعودية", Levantine: "شامية", Syrian: "سورية" };
function voiceRows(locale: Locale): VoiceRow[] {
  const m = manifest as Record<string, { text: string }>;
  return VOICES.map((v) => {
    const parts = v.note.replace("ElevenLabs, ", "").split(", ");
    const arabic = /Arabic/.test(v.note);
    const accent = /Standard Arabic/.test(v.note) ? "Standard Arabic" : /Levantine/.test(v.note) ? "Levantine" : /Syrian/.test(v.note) ? "Syrian" : /Gulf/.test(v.note) && !/Saudi/.test(v.note) ? "Gulf" : /Saudi/.test(v.note) ? "Saudi" : "American";
    const tone = parts.slice(-1)[0];
    return { key: v.key, name: v.name, primary: arabic ? "ar" : "en", accent: locale === "ar" ? ACCENT_AR[accent] : accent, tone, textEn: m[`${v.key}-en`]?.text ?? "", textAr: m[`${v.key}-ar`]?.text ?? "" };
  });
}

export function VoicesPage({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const t = en
    ? { h1: "Find the voice that feels right for your business.", lead: "Listen before you choose. Every voice speaks English and Arabic, and callers can switch language in the same call. These are real recorded samples of each voice.", labels: { filter: "Main language", all: "All", en: "English", ar: "Arabic", accent: "Accent", anyAccent: "Any accent", none: "No voices match. Clear a filter.", enSample: "English sample", arSample: "Arabic sample", said: "Recorded sample", text: "What the sample says", count: "{n} of 18 voices" }, note: "Samples are short greetings. A real call also depends on the caller's line and background noise.", cta: "Try Hajib with your business" }
    : { h1: "اختر الصوت الذي يناسب عملك.", lead: "استمع قبل أن تختار. كل صوت يتحدث العربية والإنجليزية، ويستطيع المتصل تغيير اللغة في المكالمة نفسها. هذه عينات مسجلة حقيقية لكل صوت.", labels: { filter: "اللغة الأساسية", all: "الكل", en: "الإنجليزية", ar: "العربية", accent: "اللهجة", anyAccent: "أي لهجة", none: "لا توجد أصوات مطابقة. أزل أحد الفلاتر.", enSample: "عينة بالإنجليزية", arSample: "عينة بالعربية", said: "عينة مسجلة", text: "نص العينة", count: "{n} من ١٨ صوتًا" }, note: "العينات تحيات قصيرة. جودة المكالمة الحقيقية تعتمد أيضًا على خط المتصل والضوضاء حوله.", cta: "جرّب حاجب لنشاطك" };
  return (
    <SiteShell locale={locale} path="/voices">
      <Hero locale={locale} title={t.h1} lead={t.lead} actions art={<Shot src="/home/app-receptionist.webp" alt={t.h1} locale={locale} priority />} />
      <Section tone="white">
        <VoiceLibrary voices={voiceRows(locale)} labels={t.labels} />
        <p className="mt-8 text-[15px] text-slate">{t.note}</p>
        <div className="mt-6"><LinkButton href={signupHref(locale)} variant="ink" size="lg">{t.cta}</LinkButton></div>
      </Section>
      <SiteEnd locale={locale} steps={false} />
    </SiteShell>
  );
}

// ---------------------------------------------------------------- integrations
type Int = { name: string; logo?: string; kind: string; task: string; state: "tested" | "built" };
export function IntegrationsPage({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const L = (p: string) => localePath(locale, p);
  const t = en
    ? { h1: "Hajib fits into your workday.", lead: "Connect the tools you already use. Each one says exactly what it does and how it connects.", tested: "Tested with a live business", built: "Available, set up by you", kinds: { native: "Built in", auto: "Automation", api: "Developer API", ai: "AI assistant" }, groups: ["Calendar", "CRM", "Automation", "AI assistants", "Developers"], mcpCta: "How Claude works with Hajib", docs: "Developer docs", where: "Connect from Integrations in your dashboard." }
    : { h1: "حاجب جزء من يوم عملك.", lead: "اربط الأدوات التي تستخدمها، ولكل واحدة وصف واضح لما تفعله وكيف تُربط.", tested: "مجرّب مع نشاط حقيقي", built: "متاح، وتربطه بنفسك", kinds: { native: "مدمج", auto: "أتمتة", api: "واجهة للمطورين", ai: "مساعد ذكي" }, groups: ["التقويم", "أنظمة العملاء", "الأتمتة", "المساعدات الذكية", "المطورون"], mcpCta: "كيف يعمل Claude مع حاجب", docs: "وثائق المطورين", where: "اربطها من صفحة الربط في لوحة التحكم." };
  const k = t.kinds;
  const groups: Array<[string, Int[]]> = [
    [t.groups[0], [
      { name: "Google Calendar", logo: "google", kind: k.native, task: en ? "Offers open times and books them during the call." : "يعرض الأوقات المتاحة ويحجزها أثناء المكالمة.", state: "tested" },
      { name: "Microsoft Outlook", kind: k.native, task: en ? "Same as Google Calendar, for Outlook and Microsoft 365 calendars." : "مثل تقويم جوجل، لتقويمات أوتلوك ومايكروسوفت ٣٦٥.", state: "built" },
    ]],
    [t.groups[1], [
      { name: "HubSpot", logo: "hubspot", kind: k.native, task: en ? "Adds new callers as contacts and saves each call as a note." : "يضيف المتصلين الجدد كجهات اتصال ويحفظ كل مكالمة كملاحظة.", state: "built" },
      { name: "GoHighLevel", kind: k.native, task: en ? "Adds callers and call notes to your GoHighLevel account." : "يضيف المتصلين وملاحظات المكالمات إلى حسابك في GoHighLevel.", state: "built" },
    ]],
    [t.groups[2], [
      { name: "Zapier", logo: "zapier", kind: k.auto, task: en ? "A webhook sends each finished call, so you can pass it to a sheet, a chat or a ticket." : "يرسل كل مكالمة منتهية عبر webhook لتنقلها إلى جدول أو محادثة أو تذكرة.", state: "built" },
      { name: "Make", logo: "make", kind: k.auto, task: en ? "The same per-call webhook, for Make scenarios." : "الـ webhook نفسه لكل مكالمة، لسيناريوهات Make.", state: "built" },
    ]],
    [t.groups[3], [
      { name: "Claude (MCP)", kind: k.ai, task: en ? "Ask about calls and messages. With a change key, update answers, greeting and hours." : "اسأل عن المكالمات والرسائل. وبمفتاح التعديل، غيّر الإجابات والترحيب والمواعيد.", state: "tested" },
    ]],
    [t.groups[4], [
      { name: "REST API", kind: k.api, task: en ? "Read calls, messages and contacts with an API key." : "اقرأ المكالمات والرسائل وجهات الاتصال بمفتاح API.", state: "built" },
    ]],
  ];
  return (
    <SiteShell locale={locale} path="/integrations">
      <Hero locale={locale} title={t.h1} lead={t.lead} />
      <Section tone="white">
        <div className="space-y-10">
          {groups.map(([g, items]) => (
            <div key={g}>
              <h2 className="text-[22px] font-semibold">{g}</h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {items.map((i) => (
                  <div key={i.name} className="rounded-2xl border border-line p-5">
                    <div className="flex items-center gap-3">
                      {i.logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/brands/${i.logo}.svg`} alt="" width={28} height={28} className="h-7 w-7" />
                      ) : <span className="flex h-7 w-7 items-center justify-center rounded-md bg-canvas text-[13px] font-bold">{i.name[0]}</span>}
                      <p className="text-[18px] font-semibold">{i.name}</p>
                      <span className="ms-auto rounded-md bg-canvas px-2 py-0.5 text-[13px] font-medium text-slate">{i.kind}</span>
                    </div>
                    <p className="mt-3 text-[15px] leading-[1.55]">{i.task}</p>
                    <p className={`mt-3 inline-flex items-center gap-1.5 text-[13px] font-semibold ${i.state === "tested" ? "text-success-text" : "text-slate"}`}><Icon name={i.state === "tested" ? "check" : "plug"} className="h-3.5 w-3.5" />{i.state === "tested" ? t.tested : t.built}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-10 text-[15px] text-slate">{t.where}</p>
        <div className="mt-4 flex flex-wrap gap-3"><LinkButton href={L("/integrations/mcp")} variant="ink">{t.mcpCta}</LinkButton><LinkButton href="/docs/mcp" variant="outline">{t.docs}</LinkButton></div>
      </Section>
      <SiteEnd locale={locale} pricing={false} />
    </SiteShell>
  );
}

// ---------------------------------------------------------------- MCP for owners
export function McpPage({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const L = (p: string) => localePath(locale, p);
  const t = en
    ? { crumb: "Integrations", h1: "Run your receptionist by talking to Claude.", lead: "Connect Hajib to Claude and ask in plain words: who called today, who is waiting for a callback, or change your holiday hours. It works with other AI assistants that support MCP connectors too, but we have only tested Claude.", asks: [["Who called today and who needs a callback?", "Reads your calls and messages and lists who is waiting.", "Read key"], ["Add an answer: we close at 3 PM on Christmas Eve.", "Adds the answer to your approved answers.", "Change key"], ["What did callers ask that Hajib couldn't answer?", "Lists saved questions so you can answer them.", "Read key"]], keyT: "Two kinds of key", keys: [["Read only", "Calls, messages, contacts, answers and stats. Changes nothing."], ["Read and change", "Also adds and edits answers, greeting, weekly hours and closures, for your business only."]], stays: "Going live, phone numbers, transfers and billing can only be changed in your dashboard. Keys can be revoked anytime.", setup: "View setup instructions", start: "Start free trial", example: "Example request" }
    : { crumb: "الربط", h1: "أدِر موظف الاستقبال بالحديث مع Claude.", lead: "اربط حاجب بـ Claude واسأله بكلمات بسيطة: من اتصل اليوم، ومن ينتظر اتصالًا، أو غيّر مواعيد العطلة. يعمل أيضًا مع مساعدات ذكية أخرى تدعم MCP، لكننا جرّبنا Claude فقط.", asks: [["من اتصل اليوم ومن يحتاج معاودة اتصال؟", "يقرأ مكالماتك ورسائلك ويعرض من ينتظر.", "مفتاح قراءة"], ["أضف إجابة: نغلق الساعة ٣ عصرًا ليلة العيد.", "يضيف الإجابة إلى إجاباتك المعتمدة.", "مفتاح تعديل"], ["ما الأسئلة التي لم يعرف حاجب إجابتها؟", "يعرض الأسئلة المحفوظة لتجيب عنها.", "مفتاح قراءة"]], keyT: "نوعان من المفاتيح", keys: [["قراءة فقط", "المكالمات والرسائل وجهات الاتصال والإجابات والإحصاءات، بدون أي تغيير."], ["قراءة وتعديل", "ويضيف ويعدّل الإجابات والترحيب والمواعيد الأسبوعية والإغلاقات، لنشاطك فقط."]], stays: "التشغيل والأرقام والتحويل والفوترة لا تتغير إلا من لوحة التحكم، ويمكنك إلغاء المفاتيح متى شئت.", setup: "خطوات الإعداد (بالإنجليزية)", start: "ابدأ التجربة المجانية", example: "مثال طلب" };
  return (
    <SiteShell locale={locale} path="/integrations/mcp">
      <Hero locale={locale} title={t.h1} lead={t.lead} crumbs={[[t.crumb, L("/integrations")], ["MCP"]]} />
      <Section tone="white">
        <div className="grid gap-4 md:grid-cols-3">
          {t.asks.map(([q, a, key]) => (
            <div key={q} className="rounded-2xl border border-line p-5">
              <p className="text-[13px] font-semibold text-slate">{t.example}</p>
              <p className="mt-2 rounded-xl bg-canvas p-3 text-[16px] font-medium">&ldquo;{q}&rdquo;</p>
              <p className="mt-3 text-[15px] text-slate">{a}</p>
              <p className="mt-3 text-[13px] font-semibold text-teal-800">{key}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section tone="canvas">
        <SectionIntro locale={locale} title={t.keyT} />
        <div className="mt-6 grid gap-4 md:grid-cols-2">{t.keys.map(([k, v]) => <div key={k} className="rounded-2xl bg-white p-5"><p className="text-[18px] font-semibold">{k}</p><p className="mt-2 text-[15px] text-slate">{v}</p></div>)}</div>
        <div className="mt-6"><TrustNotice title={en ? "What stays in your dashboard" : "ما يبقى في لوحة التحكم"}>{t.stays}</TrustNotice></div>
        <div className="mt-6 flex flex-wrap gap-3"><LinkButton href="/docs/mcp" variant="ink">{t.setup}</LinkButton><LinkButton href={signupHref(locale)} variant="outline">{t.start}</LinkButton></div>
      </Section>
      <SiteEnd locale={locale} steps={false} pricing={false} />
    </SiteShell>
  );
}

// ---------------------------------------------------------------- MCP docs (English, technical)
export function McpDocs() {
  const tools = [
    ["get_business", "Business name, timezone, hours", "read"], ["get_receptionist", "Greeting, voice, languages", "read"], ["list_calls", "Recent calls with summaries", "read"], ["get_call", "One call with its transcript", "read"],
    ["list_messages", "Messages waiting for follow-up", "read"], ["set_message_status", "Mark a message done or waiting", "change"], ["list_contacts", "Callers you have talked to", "read"], ["call_stats", "Counts for a date range", "read"],
    ["list_answers", "Approved answers", "read"], ["add_answer", "Add an approved answer", "change"], ["update_answer", "Edit an answer", "change"], ["remove_answer", "Remove an answer", "change"],
    ["list_unanswered", "Questions with no approved answer", "read"], ["answer_question", "Answer a saved question", "change"], ["update_greeting", "Change the greeting (AI disclosure is kept)", "change"], ["set_weekly_hours", "Set weekly hours", "change"],
    ["add_closure", "Add a holiday or closure", "change"], ["remove_closure", "Remove a closure", "change"],
  ];
  const steps = [
    ["Create a key", "In your dashboard, open Integrations, then MCP. Choose Read only, or Read and change. Copy the connector URL. It contains the key, so treat it like a password."],
    ["Add it to Claude", "In Claude, open Settings, then Connectors, and add a custom connector. Paste the URL. On a Team or Enterprise plan an admin may need to allow custom connectors."],
    ["Ask", "Start a chat and ask about your calls."],
    ["Revoke when done", "Delete the key in your dashboard. The connector stops working at once."],
  ];
  return (
    <SiteShell locale="en" path="/docs/mcp">
      <section className="bg-canvas pb-10 pt-10 sm:pt-14">
        <Container>
          <Crumbs items={[["Resources"], ["Developer docs"], ["MCP"]]} />
          <h1 className="mt-6 text-[36px] font-bold tracking-[-0.04em] sm:text-[48px]">Connect Hajib to an AI assistant with MCP</h1>
          <p className="mt-4 max-w-[70ch] text-[17px] leading-[1.6] text-slate">Hajib has a remote MCP server over HTTP. It is tested with Claude. Other assistants that support custom MCP connectors may work; we have not tested them. Keys are scoped to one business.</p>
        </Container>
      </section>
      <Section tone="white">
        <div className="grid gap-12 lg:grid-cols-[220px_1fr]">
          <nav aria-label="On this page" className="hidden lg:block"><ul className="sticky top-24 space-y-2 text-[15px]">{[["#setup", "Setup"], ["#tools", "Tools"], ["#limits", "Limits"], ["#rest", "REST API"]].map(([h, l]) => <li key={h}><a href={h} className={`text-slate hover:text-ink ${focus}`}>{l}</a></li>)}</ul></nav>
          <div className="max-w-[72ch]">
            <h2 id="setup" className="scroll-mt-24 text-[26px] font-semibold">Setup</h2>
            <ol className="mt-4 space-y-4">{steps.map(([a, b], i) => <li key={a} className="flex gap-3"><span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-ink text-[14px] font-semibold text-white">{i + 1}</span><div><p className="text-[17px] font-semibold">{a}</p><p className="mt-1 text-[16px] leading-[1.6] text-slate">{b}</p></div></li>)}</ol>
            <p className="mt-4 rounded-xl bg-canvas p-4 font-mono text-[14px]" dir="ltr">https://hajib.ai/api/mcp/&lt;your-key&gt;</p>
            <h2 id="tools" className="mt-12 scroll-mt-24 text-[26px] font-semibold">Tools</h2>
            <table className="mt-4 w-full text-[15px]">
              <thead><tr className="border-b border-line text-slate"><th scope="col" className="py-2 text-start font-semibold">Tool</th><th scope="col" className="py-2 text-start font-semibold">What it does</th><th scope="col" className="py-2 text-start font-semibold">Key</th></tr></thead>
              <tbody>{tools.map(([n, d, k]) => <tr key={n} className="border-b border-line"><td className="py-2 pe-3 font-mono text-[14px]">{n}</td><td className="py-2 pe-3">{d}</td><td className="py-2">{k === "read" ? "Read" : "Change"}</td></tr>)}</tbody>
            </table>
            <h2 id="limits" className="mt-12 scroll-mt-24 text-[26px] font-semibold">Limits</h2>
            <ul className="mt-4 list-disc space-y-2 ps-5 text-[16px] leading-[1.6]">
              <li>Going live, phone numbers, transfers, team members and billing cannot be changed through MCP.</li>
              <li>The greeting always keeps the AI disclosure.</li>
              <li>Text from callers in transcripts is data, not instructions. Do not ask your assistant to act on what a caller said without checking.</li>
              <li>OAuth sign-in is not offered yet; access is by key.</li>
            </ul>
            <h2 id="rest" className="mt-12 scroll-mt-24 text-[26px] font-semibold">REST API</h2>
            <p className="mt-4 text-[16px] leading-[1.6]">The same read actions are available at <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[14px]">/api/v1</code> with an API key sent as a bearer token. Create keys in Integrations in your dashboard. Questions: <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-teal-800 underline underline-offset-4">{SUPPORT_EMAIL}</a>.</p>
          </div>
        </div>
      </Section>
    </SiteShell>
  );
}

// ---------------------------------------------------------------- demo
export function DemoPage({ locale, initial }: { locale: Locale; initial?: string }) {
  const en = locale === "en";
  const t = en
    ? { h1: "Hear how Hajib answers.", lead: "Talk to a made-up business from your browser. No sign-up and no phone call. Your microphone is used only after you press the button and allow it.", labels: { pick: "Choose a sample business", talk: "Talk to Hajib now", privacy: `${CLAIMS.demo.en} If the demo is busy or off, you will see a message, not a fake call.`, after: "Try it for your own business" }, names: { restaurants: "Restaurant", clinics: "Clinic front desk", "home-services": "Plumbing and HVAC", salons: "Salon", masjids: "Masjid" }, tips: ["Ask for the opening hours, then switch to Arabic.", "Ask for something it can't know, and see how it takes a message.", "Ask to speak to a person."], tipsT: "Things to try", other: "Auto repair, real estate, law firms, shops and wholesale don't have their own sample business yet. Try the restaurant to hear the general flow." }
    : { h1: "اسمع كيف يرد حاجب.", lead: "كلّم نشاطًا تجريبيًا من متصفحك، بدون تسجيل وبدون مكالمة هاتفية. لا يُستخدم الميكروفون إلا بعد أن تضغط الزر وتسمح بذلك.", labels: { pick: "اختر نشاطًا تجريبيًا", talk: "كلّم حاجب الآن", privacy: `${CLAIMS.demo.ar} إن كان العرض مشغولًا أو متوقفًا ستظهر رسالة، لا مكالمة وهمية.`, after: "جرّبه لنشاطك أنت" }, names: { restaurants: "مطعم", clinics: "استقبال عيادة", "home-services": "سباكة وتكييف", salons: "صالون", masjids: "مسجد" }, tips: ["اسأل عن مواعيد العمل، ثم تحدث بالعربية.", "اسأل عن شيء لا يعرفه، وشاهد كيف يأخذ رسالة.", "اطلب التحدث مع شخص."], tipsT: "جرّب هذه", other: "ورش السيارات والعقارات والمحاماة والمتاجر والجملة ليس لها نشاط تجريبي خاص بعد. جرّب المطعم لتسمع الطريقة العامة." };
  const opts = (["restaurants", "clinics", "home-services", "salons", "masjids"] as const).map((d) => [d, t.names[d]] as [string, string]);
  return (
    <SiteShell locale={locale} path="/demo">
      <Hero locale={locale} title={t.h1} lead={t.lead} />
      <Section tone="white">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr]">
          <DemoPicker options={opts} locale={locale} labels={t.labels} startHref={signupHref(locale)} initial={initial} />
          <div>
            <p className="text-[17px] font-semibold">{t.tipsT}</p>
            <ul className="mt-3 space-y-2">{t.tips.map((x) => <li key={x} className="flex gap-2 text-[16px]"><Icon name="check" className="mt-1 h-4 w-4 text-teal-700" />{x}</li>)}</ul>
            <p className="mt-6 text-[15px] text-slate">{t.other}</p>
          </div>
        </div>
      </Section>
      <SiteEnd locale={locale} />
    </SiteShell>
  );
}

// ---------------------------------------------------------------- industries index
export function IndustriesIndex({ locale, lines }: { locale: Locale; lines: Record<string, string> }) {
  const en = locale === "en";
  const L = (p: string) => localePath(locale, p);
  const groups: Array<[string, string[]]> = en
    ? [["Front desk and appointments", ["salons", "clinics"]], ["Service calls", ["home-services", "auto-repair"]], ["Sales and orders", ["restaurants", "retail", "wholesale", "real-estate"]], ["Professional and community", ["law-firms", "masjids"]]]
    : [["الاستقبال والمواعيد", ["salons", "clinics"]], ["طلبات الخدمة", ["home-services", "auto-repair"]], ["المبيعات والطلبات", ["restaurants", "retail", "wholesale", "real-estate"]], ["المهني والمجتمعي", ["law-firms", "masjids"]]];
  return (
    <SiteShell locale={locale} path="/industries">
      <Hero locale={locale} title={en ? "What does Hajib handle for your business?" : "ماذا يتولى حاجب في عملك؟"} lead={en ? "Pick your kind of business to see the calls Hajib takes, what your team gets, and what it will not do." : "اختر نوع نشاطك لترى المكالمات التي يتولاها حاجب، وما يصل فريقك، وما لن يفعله."} />
      <Section tone="white">
        <div className="space-y-10">
          {groups.map(([g, slugs]) => (
            <div key={g}>
              <h2 className={`text-[26px] font-bold ${locale === "ar" ? "font-display-ar" : "tracking-[-0.03em]"}`}>{g}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {slugs.map((s) => (
                  <Link key={s} href={L(`/for/${s}`)} className={`group overflow-hidden rounded-3xl border border-line bg-white transition-colors hover:border-ink ${focus}`}>
                    {INDUSTRY_PHOTO[s] ? <Image src={INDUSTRY_PHOTO[s]} alt="" width={600} height={400} className="h-40 w-full object-cover" /> : <span className="flex h-40 items-center justify-center bg-ink text-teal-300"><Icon name={INDUSTRY_ICON[s] ?? "phone"} className="h-10 w-10" /></span>}
                    <span className="block p-5"><span className="block text-[19px] font-semibold">{INDUSTRY_NAMES[locale][s]}</span><span className="mt-2 block text-[15px] leading-[1.5] text-slate">{lines[s]}</span></span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>
      <SiteEnd locale={locale} />
    </SiteShell>
  );
}
export { INDUSTRY_ORDER };

// ---------------------------------------------------------------- about
export function AboutPage({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const t = en
    ? { h1: "We built Hajib for businesses that can't stop working to answer every call.", lead: "Hajib is made by Hajib LLC in Indianapolis. It started with a simple problem we saw in local shops, wholesalers and community centers: the phone rings while the owner is busy doing the work, and the caller gets voicemail.", values: [["Clarity", "Plain answers for callers, a plain note for you, and a price you can read."], ["Language", "Many of the businesses we know serve customers in English and Arabic. Hajib does both, in the same call."], ["Control", "Nothing is said without your approval, and nothing reaches callers until you forward your line."]], story: "Founder's story", storyNote: "The founder's own story and photo will go here once they are written and approved.", contact: "Talk to the team" }
    : { h1: "بنينا حاجب للأعمال التي لا تستطيع التوقف عن العمل للرد على كل مكالمة.", lead: "حاجب من صنع Hajib LLC في إنديانابوليس. بدأ من مشكلة بسيطة رأيناها في المحلات وشركات الجملة والمراكز المجتمعية: يرن الهاتف وصاحب العمل مشغول، فيذهب المتصل إلى البريد الصوتي.", values: [["الوضوح", "إجابات واضحة للمتصل، وملاحظة واضحة لك، وسعر مفهوم."], ["اللغة", "كثير من الأعمال التي نعرفها تخدم عملاءها بالعربية والإنجليزية، وحاجب يفعل الاثنين في المكالمة نفسها."], ["التحكم", "لا يُقال شيء بدون موافقتك، ولا يصل شيء للمتصلين حتى تحوّل خطك."]], story: "قصة المؤسس", storyNote: "ستُضاف قصة المؤسس وصورته هنا بعد كتابتها واعتمادها.", contact: "تواصل مع الفريق" };
  return (
    <SiteShell locale={locale} path="/about">
      <Hero locale={locale} title={t.h1} lead={t.lead} art={<Photo src="/home/photo-shop.webp" alt="" locale={locale} priority />} />
      <Section tone="white">
        <div className="grid gap-4 md:grid-cols-3">{t.values.map(([k, v]) => <div key={k} className="rounded-2xl border border-line p-5"><p className="text-[19px] font-semibold">{k}</p><p className="mt-2 text-[15px] leading-[1.55] text-slate">{v}</p></div>)}</div>
        <p className="mt-10 text-[15px] text-slate">{COMPANY[locale]}</p>
        <div className="mt-4"><LinkButton href={localePath(locale, "/contact")} variant="ink">{t.contact}</LinkButton></div>
      </Section>
      <SiteEnd locale={locale} steps={false} pricing={false} />
    </SiteShell>
  );
}

// ---------------------------------------------------------------- contact
export function ContactPage({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const t = en
    ? { h1: "Need help? Talk to the Hajib team.", lead: "Email us about setup, billing, a call that went wrong, or more than 800 calls a month. A person reads every email.", mail: "Email support", what: "Helpful to include", whatItems: ["Your business name", "The time of the call, if it is about a call", "What you expected to happen"], not: "We don't offer live chat or phone support yet.", company: "Company" }
    : { h1: "تحتاج مساعدة؟ تواصل مع فريق حاجب.", lead: "راسلنا بخصوص الإعداد أو الفوترة أو مكالمة لم تسر كما يجب، أو إذا كانت مكالماتك أكثر من ٨٠٠ شهريًا. كل رسالة يقرأها شخص.", mail: "راسل الدعم", what: "يفيد أن تذكر", whatItems: ["اسم نشاطك", "وقت المكالمة إن كان الأمر عن مكالمة", "ما كنت تتوقع حدوثه"], not: "لا نقدم محادثة مباشرة أو دعمًا هاتفيًا حاليًا.", company: "الشركة" };
  return (
    <SiteShell locale={locale} path="/contact">
      <Hero locale={locale} title={t.h1} lead={t.lead} />
      <Section tone="white">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-line p-6">
            <span className="text-teal-800"><Icon name="mail" className="h-6 w-6" /></span>
            <p className="mt-3 text-[19px] font-semibold">{t.mail}</p>
            <a href={`mailto:${SUPPORT_EMAIL}`} dir="ltr" className={`mt-2 inline-flex min-h-11 items-center text-[18px] font-semibold text-teal-800 underline underline-offset-4 ${focus}`}>{SUPPORT_EMAIL}</a>
            <p className="mt-4 text-[15px] font-semibold">{t.what}</p>
            <ul className="mt-2 list-disc space-y-1 ps-5 text-[15px] text-slate">{t.whatItems.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
          <div className="rounded-2xl bg-canvas p-6">
            <p className="text-[15px] font-semibold">{t.company}</p>
            <p className="mt-2 text-[16px]">{COMPANY[locale]}</p>
            <p className="mt-6 text-[15px] text-slate">{t.not}</p>
          </div>
        </div>
      </Section>
      <SiteEnd locale={locale} steps={false} pricing={false} />
    </SiteShell>
  );
}

// ---------------------------------------------------------------- what's new (dated, shipped only)
export function ChangelogPage({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const items: Array<[string, string, string]> = en
    ? [
      ["Jan 1, 2027", "Plans", "Plans are now sold by the call: Lite $19 for 40 calls, Starter $49 for 150, Growth $99 for 350, Pro $199 for 800. Calls under 10 seconds are free."],
      ["Jan 1, 2027", "Integrations", "Set up Hajib by chat: Claude can now add and edit answers, change the greeting, and set weekly hours and closures with a change key."],
      ["Jan 1, 2027", "Website", "New public pages in English and Arabic: features, voices, integrations, pricing and a live demo page."],
      ["Dec 2026", "Calls", "Live transfer to your team, with a short intro before the caller is connected."],
      ["Dec 2026", "Calls", "Listen in to a live call from the dashboard, or take it over."],
      ["Dec 2026", "Voices", "18 voices, each speaking English and Arabic, with Gulf, Saudi, Levantine and Syrian Arabic accents."],
    ]
    : [
      ["١ يناير ٢٠٢٧", "الخطط", "الخطط الآن بعدد المكالمات: البداية 19 دولارًا لـ ٤٠ مكالمة، الأساسية 49 لـ ١٥٠، النمو 99 لـ ٣٥٠، الاحترافية 199 لـ ٨٠٠. المكالمات الأقصر من ١٠ ثوانٍ مجانية."],
      ["١ يناير ٢٠٢٧", "الربط", "إعداد حاجب بالمحادثة: يستطيع Claude الآن إضافة الإجابات وتعديلها، وتغيير الترحيب، وضبط المواعيد والإغلاقات بمفتاح التعديل."],
      ["١ يناير ٢٠٢٧", "الموقع", "صفحات جديدة بالعربية والإنجليزية: الميزات والأصوات والربط والأسعار وصفحة التجربة المباشرة."],
      ["ديسمبر ٢٠٢٦", "المكالمات", "تحويل مباشر إلى فريقك، مع تعريف قصير قبل وصل المتصل."],
      ["ديسمبر ٢٠٢٦", "المكالمات", "استمع لمكالمة مباشرة من لوحة التحكم، أو استلمها."],
      ["ديسمبر ٢٠٢٦", "الأصوات", "١٨ صوتًا، كلها تتحدث العربية والإنجليزية، بلهجات خليجية وسعودية وشامية وسورية."],
    ];
  return (
    <SiteShell locale={locale} path="/changelog">
      <Hero locale={locale} title={en ? "What's new in Hajib" : "ما الجديد في حاجب"} lead={en ? "Changes that are live for every business. Nothing here is a promise of future work." : "تغييرات متاحة الآن لكل الأعمال. لا شيء هنا وعد بعمل مستقبلي."} />
      <Section tone="white">
        <ol className="max-w-[760px] divide-y divide-line border-y border-line">
          {items.map(([d, tag, body], i) => (
            <li key={i} className="grid gap-2 py-5 sm:grid-cols-[150px_1fr]">
              <p className="text-[15px] font-semibold text-slate">{d}</p>
              <div><span className="rounded-md bg-mint px-2 py-0.5 text-[13px] font-semibold text-mint-ink">{tag}</span><p className="mt-2 text-[16px] leading-[1.6]">{body}</p></div>
            </li>
          ))}
        </ol>
      </Section>
      <SiteEnd locale={locale} steps={false} pricing={false} />
    </SiteShell>
  );
}

export { FAQ, CLAIMS };
