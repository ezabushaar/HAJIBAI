import Image from "next/image";
import Link from "next/link";
import { INDUSTRY_ICON, INDUSTRY_PHOTO, SiteEnd, h1Big, h2Big } from "@/components/site/kit";
import { SiteShell } from "@/components/site/shell";
import { Container, Crumbs, FAQ, Icon, LinkButton, OutcomeBadge, Section, SectionIntro, TrustNotice, display, h2Class, focus } from "@/components/site/ui";
import { CLAIMS } from "@/lib/site/claims";
import { INDUSTRY_PAGES } from "@/lib/site/industry-pages";
import { INDUSTRY_NAMES, localePath, type Locale } from "@/lib/site/nav";
import { industry as industryMeta } from "@/lib/industries";

// One template for all 20 industry pages (brief 7.5): hero with a real outcome card, limits next
// to the call to action, three caller jobs, one written call, what happens after, exact limits,
// plans line and sector questions. The demo button names exactly which sample it opens.
const W = {
  en: { ind: "Industries", start: "Start free trial", hear: "Hear the sample business", hearGeneral: "Hear a general sample (restaurant)", jobsT: "Calls Hajib handles for you", callT: "One call, start to finish", sample: "Sample call, written example", hajib: "Hajib", caller: "Caller", gets: "What your team gets", afterT: "After the call", limitsT: "What it will not do", common: ["Not an emergency line. Callers with an emergency are told to call 911.", "Answers only from what you approved.", "Says it is an AI on every call."], plans: "Same plans as every business", month: "/mo", calls: "calls", seePlans: "See plans", faqT: "Questions", related: "Related industries", illustration: "Illustration" },
  ar: { ind: "القطاعات", start: "ابدأ التجربة المجانية", hear: "اسمع النشاط التجريبي", hearGeneral: "اسمع مثالًا عامًا (مطعم)", jobsT: "مكالمات يتولاها حاجب", callT: "مكالمة واحدة من البداية للنهاية", sample: "مثال مكتوب لمكالمة", hajib: "حاجب", caller: "المتصل", gets: "ما يصل فريقك", afterT: "بعد المكالمة", limitsT: "ما لن يفعله", common: ["ليس خط طوارئ، ويُطلب من المتصل في حالة الطوارئ الاتصال بـ 911.", "يجيب فقط مما اعتمدته.", "يقول إنه مساعد ذكي في كل مكالمة."], plans: "الخطط نفسها لكل الأعمال", month: "/شهريًا", calls: "مكالمة", seePlans: "اطّلع على الخطط", faqT: "أسئلة", related: "قطاعات مرتبطة", illustration: "رسم توضيحي" },
};

export function IndustryLanding({ slug, locale }: { slug: string; locale: Locale }) {
  const p = INDUSTRY_PAGES[slug][locale];
  const w = W[locale];
  const L = (x: string) => localePath(locale, x);
  const hasDemo = industryMeta(slug)?.demo ?? false;
  const signup = `${locale === "ar" ? "/ar" : ""}/signup?industry=${slug}`;
  const photo = INDUSTRY_PHOTO[slug];
  const demoHref = `${L("/demo")}?d=${hasDemo ? slug : "restaurants"}`;
  return (
    <SiteShell locale={locale} path={`/for/${slug}`}>
      <section className="bg-sand pb-14 pt-10 sm:pb-20 sm:pt-14">
        <Container>
          <Crumbs items={[[w.ind, L("/industries")], [INDUSTRY_NAMES[locale][slug]]]} />
          <div className="mt-6 grid items-start gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ink text-teal-300"><Icon name={INDUSTRY_ICON[slug] ?? "phone"} className="h-6 w-6" /></span>
              <h1 className={`mt-5 text-balance ${h1Big(locale)}`}>{p.h1}</h1>
              <p className="mt-4 max-w-[56ch] text-[18px] leading-[1.6] text-slate">{p.lead}</p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <LinkButton href={signup} variant="ink" size="lg">{w.start}</LinkButton>
                <LinkButton href={demoHref} variant="outline" size="lg" icon="play">{hasDemo ? w.hear : w.hearGeneral}</LinkButton>
              </div>
              <p className="mt-4 flex items-center gap-2 text-[15px] text-slate"><Icon name="check" className="h-4 w-4 text-teal-700" />{CLAIMS.trial[locale]}</p>
              {p.notice ? <div className="mt-6"><TrustNotice title={p.notice[0]}>{p.notice[1]}</TrustNotice></div> : null}
            </div>
            <div>
            {photo ? (
              <div className="relative overflow-hidden rounded-[28px]">
                <Image src={photo} alt={INDUSTRY_NAMES[locale][slug]} width={1200} height={800} priority className="h-[240px] w-full object-cover sm:h-[300px]" sizes="(min-width: 1024px) 600px, 100vw" />
                <span className="absolute start-3 top-3 rounded-full bg-black/45 px-2.5 py-0.5 text-[12px] font-medium text-white">{w.illustration}</span>
              </div>
            ) : null}
            <div className={`relative rounded-[22px] bg-ink p-4 text-white shadow-[0_30px_60px_-30px_rgba(10,26,31,0.6)] sm:p-5 ${photo ? "-mt-16 mx-3 sm:mx-6" : ""}`}>
              <div className="flex items-center justify-between text-[13px] text-[#B9C9C7]"><span className="font-semibold text-white" dir="auto">{p.call.biz}</span><span>{w.sample}</span></div>
              <ol className="mt-4 space-y-2.5">
                {p.call.lines.map(([who, text], i) => (
                  <li key={i} className={`flex ${who === "hajib" ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 ${who === "hajib" ? "bg-[#183239]" : "bg-white text-ink"}`}>
                      <p className={`text-[12px] font-semibold ${who === "hajib" ? "text-teal-300" : "text-slate"}`}>{who === "hajib" ? w.hajib : w.caller}</p>
                      <p className="mt-0.5 text-[15px] leading-[1.5]" dir="auto">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-4 rounded-2xl bg-white p-4 text-ink">
                <div className="flex items-center justify-between gap-2"><p className="text-[13px] text-slate">{w.gets}</p><OutcomeBadge kind={p.call.outcome}>{p.call.label}</OutcomeBadge></div>
                <p className="mt-1 text-[17px] font-semibold">{p.call.title}</p>
                <dl className="mt-2 space-y-1 text-[14px]">{p.call.rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-line pb-1"><dt className="text-slate">{k}</dt><dd className="text-end font-medium" dir="auto">{v}</dd></div>)}</dl>
              </div>
            </div>
            </div>
          </div>
        </Container>
      </section>
      <Section tone="white">
        <h2 className={h2Big(locale)}>{w.jobsT}</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {p.jobs.map((j) => (
            <div key={j.ask} className="flex flex-col rounded-3xl bg-canvas p-6"><span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-teal-700"><Icon name="phone" className="h-5 w-5" /></span>
              <p className="text-[19px] font-semibold leading-snug" dir="auto">&ldquo;{j.ask}&rdquo;</p>
              <div className="mt-3"><OutcomeBadge kind={j.outcome}>{j.label}</OutcomeBadge></div>
              <p className="mt-3 text-[15px] leading-[1.55] text-slate">{j.note}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section tone="canvas">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className={h2Class(locale)}>{w.afterT}</h2>
            <ol className="mt-6 space-y-3">{p.after.map((x, i) => <li key={x} className="flex gap-3 text-[16px] leading-[1.55]"><span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-white">{i + 1}</span>{x}</li>)}</ol>
          </div>
          <div>
            <h2 className={h2Class(locale)}>{w.limitsT}</h2>
            <ul className="mt-6 space-y-3">{[...p.limits, ...w.common].map((x) => <li key={x} className="flex gap-3 text-[16px] leading-[1.55]"><Icon name="x" className="mt-1 h-4 w-4 text-danger-text" />{x}</li>)}</ul>
          </div>
        </div>
      </Section>
      <Section tone="white">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.5fr]">
          <h2 className={h2Big(locale)}>{w.faqT}</h2>
          <FAQ items={p.faq} locale={locale} />
        </div>
      </Section>
      <Section tone="sand">
        <p className="text-[15px] font-semibold text-slate">{w.related}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {p.related.map((r) => (
            <Link key={r} href={L(`/for/${r}`)} className={`overflow-hidden rounded-3xl bg-white transition-transform hover:-translate-y-0.5 ${focus}`}>
              {INDUSTRY_PHOTO[r] ? <Image src={INDUSTRY_PHOTO[r]} alt="" width={600} height={400} className="h-36 w-full object-cover" /> : <span className="flex h-36 items-center justify-center bg-ink text-teal-300"><Icon name={INDUSTRY_ICON[r] ?? "phone"} className="h-10 w-10" /></span>}
              <span className="block p-5"><span className="block text-[18px] font-semibold">{INDUSTRY_NAMES[locale][r]}</span><span className="mt-1 block text-[15px] text-slate">{INDUSTRY_PAGES[r][locale].line}</span></span>
            </Link>
          ))}
        </div>
      </Section>
      <SiteEnd locale={locale} />
    </SiteShell>
  );
}
