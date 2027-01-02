// Home feature section, bento version (direction B, picked Jan 2 2027).
// Each tile shows the feature working. Sample content is made up and labelled.
import Image from "next/image";
import Link from "next/link";
import { Icon, focus } from "@/components/site/ui";
import type { Locale } from "@/lib/site/nav";

const T = {
  en: {
    title: "More than answering calls.", seeAll: "See all features", sample: "Sample",
    lang: "English and Arabic, same call", q: "Do you deliver to Carmel?", a: "نعم، نوصّل إلى كارمل خلال ساعة.", aDir: "rtl",
    book: "Appointment booking", slots: ["Fri 5", "Sat 11", "Sat 2", "Sat 4", "Mon 9", "Mon 1"], cal: "With a connected Google or Outlook calendar",
    listen: "Listen in or take over", takeOver: "Take over",
    transfer: "Call transfers", to: "To Sara", toB: "\"Dana, wants a quote for a new water heater.\"",
    note: "Call summaries", noteT: "Missed you at 7:42 pm: Jen", noteB: "Wants the blue rain jacket in medium. Call back before noon.", flag: "Needs a call back",
    tools: "Integrations",
  },
  ar: {
    title: "أكثر من مجرد الرد على المكالمات.", seeAll: "كل الميزات", sample: "مثال",
    lang: "العربية والإنجليزية في المكالمة نفسها", q: "عندكم توصيل لكارمل؟", a: "Yes, we deliver to Carmel within the hour.", aDir: "ltr",
    book: "حجز المواعيد", slots: ["الجمعة 5", "السبت 11", "السبت 2", "السبت 4", "الاثنين 9", "الاثنين 1"], cal: "مع تقويم جوجل أو أوتلوك المتصل",
    listen: "استمع للمكالمة أو تولَّ الرد عليها", takeOver: "تولَّ الرد",
    transfer: "تحويل المكالمات", to: "إلى سارة", toB: "«دانة، تريد عرض سعر لسخان ماء جديد.»",
    note: "ملخصات المكالمات", noteT: "فاتتك الساعة 7:42 مساءً: جين", noteB: "تريد الجاكيت الأزرق مقاس وسط. اتصل بها قبل الظهر.", flag: "تحتاج معاودة اتصال",
    tools: "الربط مع أدواتك",
  },
} as const;

const BRANDS: Array<[string, string]> = [["hubspot", "HubSpot"], ["zapier", "Zapier"], ["make", "Make"], ["google", "Google Calendar"]];

export function HomeBento({ locale, h2, seeAllHref }: { locale: Locale; h2: string; seeAllHref?: string }) {
  const t = T[locale];
  const base = "relative overflow-hidden rounded-3xl p-6 text-ink";
  const card = `${base} bg-white`;
  const Tag = () => <span className="rounded-full bg-canvas px-2 py-0.5 text-[12px] font-medium text-slate">{t.sample}</span>;
  return (
    <section className="bg-ink py-16 text-white sm:py-24">
      <div className="mx-auto w-full max-w-[1200px] px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 className={h2}>{t.title}</h2>
          {seeAllHref && <Link href={seeAllHref} className={`text-[16px] font-semibold text-teal-300 underline underline-offset-4 ${focus}`}>{t.seeAll}</Link>}
        </div>
        <div className="mt-10 grid gap-4 md:auto-rows-[220px] md:grid-cols-4">
          <div className={`${card} md:col-span-2`}>
            <div className="flex items-start justify-between gap-2"><p className="text-[20px] font-semibold">{t.lang}</p><Tag /></div>
            <div className="mt-5 space-y-2 text-[15px]">
              <p className="w-fit rounded-2xl bg-canvas px-4 py-2">{t.q}</p>
              <p className="ms-auto w-fit rounded-2xl bg-teal-500 px-4 py-2" dir={t.aDir}>{t.a}</p>
            </div>
          </div>
          <div className={card}>
            <p className="text-[20px] font-semibold">{t.book}</p>
            <div className="mt-4 grid grid-cols-3 gap-1.5 text-center text-[13px]">
              {t.slots.map((d, i) => <span key={d} className={`rounded-lg py-2 ${i === 2 ? "bg-ink text-white" : "bg-canvas"}`}>{d}</span>)}
            </div>
            <p className="mt-3 text-[13px] text-slate">{t.cal}</p>
          </div>
          <div className={`${base} bg-teal-500`}>
            <p className="text-[20px] font-semibold">{t.listen}</p>
            <div aria-hidden className="mt-6 flex h-10 items-center gap-[3px]" style={{ direction: "ltr" }}>{[8, 18, 30, 14, 26, 34, 12, 22, 30, 10, 20, 28, 16, 8, 24, 32, 12].map((h, i) => <span key={i} className="w-1 rounded-full bg-ink/70" style={{ height: h }} />)}</div>
            <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-[14px] font-semibold text-white"><Icon name="mic" className="h-4 w-4" />{t.takeOver}</span>
          </div>
          <div className={card}>
            <p className="text-[20px] font-semibold">{t.transfer}</p>
            <div className="mt-4 rounded-2xl bg-canvas p-3 text-[14px]"><span className="flex items-center gap-2 font-semibold"><Icon name="transfer" className="h-4 w-4 text-teal-700" />{t.to}</span><span className="mt-1 block text-slate">{t.toB}</span></div>
          </div>
          <div className={`${card} md:col-span-2`}>
            <div className="flex items-start justify-between gap-2"><p className="text-[20px] font-semibold">{t.note}</p><Tag /></div>
            <div className="mt-4 rounded-2xl border border-line p-4 text-[14px]">
              <span className="flex items-center gap-2 font-semibold"><Icon name="mail" className="h-4 w-4 text-teal-700" />{t.noteT}</span>
              <span className="mt-1 block text-slate">{t.noteB}</span>
              <span className="mt-3 inline-flex rounded-full bg-warning-subtle px-2.5 py-0.5 text-[12px] font-semibold text-warning-text">{t.flag}</span>
            </div>
          </div>
          <div className={card}>
            <p className="text-[20px] font-semibold">{t.tools}</p>
            <ul className="mt-5 grid grid-cols-2 gap-3">{BRANDS.map(([b, n]) => <li key={b} className="flex h-12 items-center justify-center rounded-xl bg-canvas"><Image src={`/brands/${b}.svg`} alt={n} width={72} height={24} className="h-6 w-auto" /></li>)}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}
