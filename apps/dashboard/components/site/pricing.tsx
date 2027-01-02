import { HomePricing } from "@/components/site/home-plans";
import { SiteShell } from "@/components/site/shell";
import { Container, FAQ, Icon, LinkButton, Section, SectionIntro, display } from "@/components/site/ui";
import { CLAIMS, SUPPORT_EMAIL } from "@/lib/site/claims";
import type { Locale } from "@/lib/site/nav";

// Pricing (brief section 8). Nothing is recommended until the visitor picks a range. The counting
// rule is the one the database runs (compute_usage, migration 0068), with worked examples.
const C = {
  en: {
    h1: "Simple plans. Clear call allowances.",
    lead: "Every plan has every feature. You choose how many calls a month. Start with a free trial, no card.",
    sel: { ask: "How many calls do you get in a typical month?", ranges: ["40 or fewer", "41 to 150", "151 to 350", "351 to 800", "Over 800"], suggested: "Suggested for your estimate", month: "/month", calls: "calls a month", start: "Start free trial", over: "Need a higher call allowance? Contact our team.", overCta: "Email the team", overHref: `mailto:${SUPPORT_EMAIL}?subject=More%20than%20800%20calls` },
    everyT: "Included in every plan",
    every: [
      ["Answer calls", ["English and Arabic, 18 voices", "Answers from the business information you review", "Suggests answers from your website", "Tells callers it is an AI assistant"]],
      ["Handle requests", ["Books into a connected Google or Outlook calendar", "Call transfers to your team", "Takes order and booking requests for your team", "Return calls from your dashboard"]],
      ["Follow up", ["Email call summaries", "Daily and weekly reports, priority alerts", "Transcripts when transcription is on", "HubSpot, GoHighLevel, Zapier, Make, Claude, REST API"]],
    ] as Array<[string, string[]]>,
    notT: "Not currently available", not: ["Text messages to callers", "Audio recordings", "Number porting", "HIPAA compliance"],
    howT: "How usage is counted",
    howL: CLAIMS.counting.en,
    ex: [["An 8-second hang-up", "Doesn't count"], ["One 2-minute question", "1 call"], ["40 calls of 2 minutes each", "40 calls (80 min ÷ 3 = 27, so calls are higher)"], ["20 calls of 6 minutes each", "40 calls (120 min ÷ 3 = 40, so minutes are higher)"]],
    exHead: ["Example", "Uses"],
    faq: [
      ["Do callbacks count?", "Yes. Answered calls and callbacks you make through Hajib share the same monthly allowance."],
      ["What happens when I reach my allowance?", CLAIMS.atLimit.en],
      ["What happens when the trial ends?", "Hajib only takes messages until you choose a plan. Your settings and answers stay saved. No payment method is on file, so nothing is charged."],
      ["How does billing work?", "Monthly billing. Change plans or cancel anytime from your dashboard."],
      ["Is a phone number included?", "Yes. Every plan includes one local U.S. number. You can keep your own number by forwarding it to Hajib."],
    ] as Array<[string, string]>,
    faqT: "Billing questions",
    end: "Start with 14 days or 50 calls, free.",
    start: "Start free trial",
  },
  ar: {
    h1: "خطط بسيطة. عدد مكالمات واضح.",
    lead: "كل خطة فيها كل الميزات، وأنت تختار عدد المكالمات في الشهر. ابدأ بتجربة مجانية، لا حاجة إلى بطاقة ائتمان.",
    sel: { ask: "كم مكالمة تصلك في الشهر عادة؟", ranges: ["40 أو أقل", "41 إلى 150", "151 إلى 350", "351 إلى 800", "أكثر من 800"], suggested: "مقترحة حسب تقديرك", month: "/شهريًا", calls: "مكالمة شهريًا", start: "ابدأ تجربتك المجانية", over: "تحتاج حدًّا شهريًا أعلى؟ تواصل مع فريقنا.", overCta: "راسل الفريق", overHref: `mailto:${SUPPORT_EMAIL}?subject=More%20than%20800%20calls` },
    everyT: "مشمول في كل الخطط",
    every: [
      ["الرد على المكالمات", ["العربية والإنجليزية، 18 صوتًا", "يجيب من معلومات نشاطك التي راجعتها", "يقترح إجابات من موقعك", "يعرّف نفسه بأنه مساعد يعمل بالذكاء الاصطناعي"]],
      ["تنفيذ الطلبات", ["يحجز في تقويم جوجل أو أوتلوك المتصل", "تحويل المكالمات إلى فريقك", "يسجّل طلبات الشراء والحجز لفريقك", "معاودة الاتصال من لوحة التحكم"]],
      ["متابعة المكالمات", ["ملخصات المكالمات عبر البريد الإلكتروني", "تقارير يومية وأسبوعية، وتنبيهات الأولوية", "النصوص عند تفعيل التفريغ", "HubSpot وGoHighLevel وZapier وMake وClaude وواجهة REST"]],
    ] as Array<[string, string[]]>,
    notT: "غير متاح حاليًا", not: ["الرسائل النصية للمتصلين", "تسجيلات صوت المكالمات", "نقل الرقم", "التوافق مع HIPAA"],
    howT: "كيف يُحتسب الاستخدام",
    howL: CLAIMS.counting.ar,
    ex: [["إنهاء المكالمة بعد ٨ ثوانٍ", "لا تُحتسب"], ["سؤال واحد لمدة دقيقتين", "مكالمة واحدة"], ["٤٠ مكالمة كل منها دقيقتان", "٤٠ مكالمة (٨٠ دقيقة ÷ ٣ = ٢٧، والمكالمات أكثر)"], ["٢٠ مكالمة كل منها ٦ دقائق", "٤٠ مكالمة (١٢٠ دقيقة ÷ ٣ = ٤٠، والدقائق أكثر)"]],
    exHead: ["مثال", "يُحتسب"],
    faq: [
      ["هل تُحتسب معاودة الاتصال؟", "نعم. المكالمات التي تم الرد عليها ومعاودة الاتصال عبر حاجب تُحتسب من الحد الشهري نفسه."],
      ["ماذا يحدث عند بلوغ الحد الشهري؟", CLAIMS.atLimit.ar],
      ["ماذا يحدث عند انتهاء التجربة؟", "يكتفي حاجب بتسجيل الرسائل حتى تختار خطة، وتبقى إعداداتك وإجاباتك محفوظة. لا توجد وسيلة دفع مسجلة، فلا يُخصم أي مبلغ."],
      ["كيف تتم الفوترة؟", "فوترة شهرية، ويمكنك تغيير الخطة أو الإلغاء متى شئت من لوحة التحكم."],
      ["هل رقم الهاتف مشمول؟", "نعم. تشمل كل خطة رقمًا محليًا أمريكيًا واحدًا، ويمكنك الاحتفاظ برقمك الحالي بتحويله إلى حاجب."],
    ] as Array<[string, string]>,
    faqT: "أسئلة الفوترة",
    end: "ابدأ بـ ١٤ يومًا أو ٥٠ مكالمة مجانًا.",
    start: "ابدأ تجربتك المجانية",
  },
} as const;

export function PricingPage({ locale }: { locale: Locale }) {
  const c = C[locale];
  const signup = locale === "ar" ? "/ar/signup" : "/signup";
  return (
    <SiteShell locale={locale} path="/pricing">
      <HomePricing locale={locale} asPage h2={`text-[38px] font-bold sm:text-[54px] ${display(locale)}`} overHref={c.sel.overHref} />
      <Section tone="white">
        <SectionIntro locale={locale} title={c.everyT} />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {c.every.map(([g, items], gi) => (
            <div key={g} className="rounded-3xl border border-line p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-mint text-mint-ink"><Icon name={(["phone", "transfer", "mail"] as const)[gi]} className="h-5 w-5" /></span>
              <p className="mt-4 text-[19px] font-semibold">{g}</p>
              <ul className="mt-3 space-y-2">{items.map((x) => <li key={x} className="flex gap-2 text-[15px]"><Icon name="check" className="mt-0.5 h-4 w-4 text-teal-700" />{x}</li>)}</ul>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-2xl bg-canvas p-5">
          <p className="text-[15px] font-semibold">{c.notT}</p>
          <ul className="mt-3 flex flex-wrap gap-2">{c.not.map((x) => <li key={x} className="rounded-full border border-line bg-white px-3 py-1 text-[14px] text-slate">{x}</li>)}</ul>
        </div>
      </Section>
      <Section tone="canvas" id="usage">
        <div className="grid gap-10 lg:grid-cols-2">
          <SectionIntro locale={locale} title={c.howT} lead={c.howL} />
          <table className="w-full self-start overflow-hidden rounded-2xl bg-white text-[15px]">
            <thead><tr className="border-b border-line text-start text-slate">{c.exHead.map((h) => <th key={h} scope="col" className="p-4 text-start font-semibold">{h}</th>)}</tr></thead>
            <tbody>{c.ex.map(([a, b]) => <tr key={a} className="border-b border-line last:border-0"><td className="p-4">{a}</td><td className="p-4 font-medium">{b}</td></tr>)}</tbody>
          </table>
        </div>
      </Section>
      <Section tone="white">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <SectionIntro locale={locale} title={c.faqT} />
          <FAQ items={[...c.faq]} locale={locale} />
        </div>
      </Section>
      <section className="bg-ink py-14 text-white">
        <Container className="flex flex-wrap items-center justify-between gap-6">
          <p className={`text-[26px] font-semibold sm:text-[32px] ${display(locale)}`}>{c.end}</p>
          <LinkButton href={signup} size="lg">{c.start}</LinkButton>
        </Container>
      </section>
    </SiteShell>
  );
}
