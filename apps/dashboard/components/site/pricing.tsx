import { PricingSelector } from "@/components/site/interactive";
import { SiteShell } from "@/components/site/shell";
import { Container, FAQ, Icon, LinkButton, Section, SectionIntro, display } from "@/components/site/ui";
import { CLAIMS, SUPPORT_EMAIL, planRows } from "@/lib/site/claims";
import type { Locale } from "@/lib/site/nav";

// Pricing (brief section 8). Nothing is recommended until the visitor picks a range. The counting
// rule is the one the database runs (compute_usage, migration 0068), with worked examples.
const C = {
  en: {
    h1: "Simple plans. Clear call allowances.",
    lead: "Every plan has every feature. You choose how many calls a month. Start with a free trial, no card.",
    sel: { ask: "How many calls do you get in a typical month?", ranges: ["Under 40", "41 to 150", "151 to 350", "351 to 800", "Over 800"], suggested: "Suggested for your estimate", month: "/month", calls: "calls a month", start: "Start free trial", over: "For more than 800 calls a month, email us and we will set up the right allowance.", overCta: "Email the team", overHref: `mailto:${SUPPORT_EMAIL}?subject=More%20than%20800%20calls` },
    everyT: "On every plan",
    every: [
      ["Answer calls", ["English and Arabic, 18 voices", "Answers from what you approve", "Reads your website to suggest answers", "Says it is an AI on every call"]],
      ["Work during the call", ["Books into Google or Outlook calendar (when connected)", "Warm transfer to your team", "Takes orders and requests for your team", "Callbacks from your dashboard"]],
      ["After the call", ["Email note after every call", "Daily and weekly digests, urgent alerts", "Transcripts in your dashboard", "HubSpot, GoHighLevel, Zapier, Make, Claude (MCP), REST API"]],
    ] as Array<[string, string[]]>,
    notT: "Not included today", not: ["Texting callers", "Call recording (audio)", "Moving your number to Hajib (porting)", "HIPAA compliance"],
    howT: "How calls are counted",
    howL: CLAIMS.counting.en,
    ex: [["8 second hang-up", "0 calls"], ["2 minute question", "1 call"], ["40 calls of 2 minutes each", "40 calls (80 min ÷ 3 = 27, calls are higher)"], ["20 calls of 6 minutes each", "40 calls (120 min ÷ 3 = 40, minutes are higher)"]],
    exHead: ["Example", "Counts as"],
    faq: [
      ["Do calls out count too?", "Yes. Calls in and callbacks you make through Hajib share the same allowance."],
      ["What happens when I use up my calls?", CLAIMS.atLimit.en],
      ["What happens when the trial ends?", "Hajib keeps answering, but only to take messages, until you pick a plan. Your settings and answers stay saved. No card is on file, so nothing is charged."],
      ["Is there a contract?", "No. Pay monthly. Change plans or cancel anytime from your dashboard."],
      ["Is a phone number included?", "Yes, one local number is included on every plan. You keep your own number by forwarding it to Hajib."],
    ] as Array<[string, string]>,
    faqT: "Billing questions",
    end: "Start with 14 days or 50 calls, free.",
    start: "Start free trial",
  },
  ar: {
    h1: "خطط بسيطة. عدد مكالمات واضح.",
    lead: "كل خطة فيها كل الميزات، وأنت تختار عدد المكالمات في الشهر. ابدأ بتجربة مجانية، بدون بطاقة.",
    sel: { ask: "كم مكالمة تصلك في الشهر عادة؟", ranges: ["أقل من 40", "41 إلى 150", "151 إلى 350", "351 إلى 800", "أكثر من 800"], suggested: "مقترحة حسب تقديرك", month: "/شهريًا", calls: "مكالمة شهريًا", start: "ابدأ التجربة المجانية", over: "لأكثر من ٨٠٠ مكالمة شهريًا، راسلنا وسنجهز العدد المناسب.", overCta: "راسل الفريق", overHref: `mailto:${SUPPORT_EMAIL}?subject=More%20than%20800%20calls` },
    everyT: "في كل الخطط",
    every: [
      ["الرد على المكالمات", ["العربية والإنجليزية، ١٨ صوتًا", "يجيب مما تعتمده", "يقرأ موقعك ليقترح إجابات", "يقول إنه مساعد ذكي في كل مكالمة"]],
      ["أثناء المكالمة", ["يحجز في تقويم جوجل أو أوتلوك (بعد الربط)", "تحويل مع تعريف إلى فريقك", "يأخذ الطلبات لفريقك", "معاودة الاتصال من لوحة التحكم"]],
      ["بعد المكالمة", ["بريد بعد كل مكالمة", "ملخص يومي وأسبوعي، وتنبيهات عاجلة", "نصوص المكالمات في لوحة التحكم", "HubSpot وGoHighLevel وZapier وMake وClaude (MCP) وواجهة REST"]],
    ] as Array<[string, string[]]>,
    notT: "غير متاح حاليًا", not: ["الرسائل النصية للمتصلين", "تسجيل صوت المكالمات", "نقل رقمك إلى حاجب", "التوافق مع HIPAA"],
    howT: "كيف تُحسب المكالمات",
    howL: CLAIMS.counting.ar,
    ex: [["إغلاق بعد ٨ ثوانٍ", "صفر"], ["سؤال لمدة دقيقتين", "مكالمة واحدة"], ["٤٠ مكالمة كل منها دقيقتان", "٤٠ مكالمة (٨٠ دقيقة ÷ ٣ = ٢٧، والمكالمات أكثر)"], ["٢٠ مكالمة كل منها ٦ دقائق", "٤٠ مكالمة (١٢٠ دقيقة ÷ ٣ = ٤٠، والدقائق أكثر)"]],
    exHead: ["مثال", "يُحسب"],
    faq: [
      ["هل تُحسب المكالمات الصادرة؟", "نعم. المكالمات الواردة ومعاودة الاتصال عبر حاجب تُحسب من العدد نفسه."],
      ["ماذا يحدث حين تنتهي مكالماتي؟", CLAIMS.atLimit.ar],
      ["ماذا يحدث عند انتهاء التجربة؟", "يستمر حاجب في الرد لكن لأخذ الرسائل فقط حتى تختار خطة، وتبقى إعداداتك وإجاباتك محفوظة. لا توجد بطاقة مسجلة، فلا يُخصم شيء."],
      ["هل يوجد عقد؟", "لا. تدفع شهريًا، وتغيّر الخطة أو تلغي متى شئت من لوحة التحكم."],
      ["هل الرقم مشمول؟", "نعم، رقم محلي واحد في كل خطة. وتحتفظ برقمك الحالي بتحويله إلى حاجب."],
    ] as Array<[string, string]>,
    faqT: "أسئلة الفوترة",
    end: "ابدأ بـ ١٤ يومًا أو ٥٠ مكالمة مجانًا.",
    start: "ابدأ التجربة المجانية",
  },
} as const;

export function PricingPage({ locale }: { locale: Locale }) {
  const c = C[locale];
  const signup = locale === "ar" ? "/signup?lang=ar" : "/signup";
  return (
    <SiteShell locale={locale} path="/pricing">
      <section className="bg-canvas pb-14 pt-14 sm:pt-20">
        <Container>
          <h1 className={`max-w-[18ch] text-[38px] font-bold sm:text-[54px] ${display(locale)}`}>{c.h1}</h1>
          <p className="mt-4 max-w-[60ch] text-[18px] leading-[1.6] text-slate">{c.lead}</p>
          <div className="mt-10"><PricingSelector plans={planRows(locale)} locale={locale} labels={c.sel} /></div>
          <p className="mt-5 text-[15px] text-slate">{CLAIMS.trial[locale]}</p>
        </Container>
      </section>
      <Section tone="white">
        <SectionIntro locale={locale} title={c.everyT} />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {c.every.map(([g, items]) => (
            <div key={g} className="rounded-2xl border border-line p-5">
              <p className="text-[17px] font-semibold">{g}</p>
              <ul className="mt-3 space-y-2">{items.map((x) => <li key={x} className="flex gap-2 text-[15px]"><Icon name="check" className="mt-0.5 h-4 w-4 text-teal-700" />{x}</li>)}</ul>
            </div>
          ))}
        </div>
        <div className="mt-6 rounded-2xl bg-canvas p-5">
          <p className="text-[15px] font-semibold">{c.notT}</p>
          <p className="mt-1 text-[15px] text-slate">{c.not.join(" · ")}</p>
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
