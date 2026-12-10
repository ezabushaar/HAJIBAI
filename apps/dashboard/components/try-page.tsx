import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { TestCall } from "@/components/test-call";
import { INDUSTRIES, type Industry } from "@/lib/industries";

// The live demo the static landing pages link to: one dark screen, one call, the other demos beside it.
const COPY = {
  en: {
    title: "Talk to Hajib now",
    body: "You are calling a made-up {name}. Ask anything a customer would. Two minutes, from your browser, no sign-up, nothing is recorded.",
    honest: "Hajib always tells callers it is an AI, and only says what the business approved.",
    others: "Try it as another business",
    back: "Back to the page",
    start: "Start your receptionist",
  },
  ar: {
    title: "كلّم حاجب الآن",
    body: "أنت تتصل بنشاط تجريبي في قطاع {name}. اسأل أي شيء يسأله العميل. دقيقتان من المتصفح، بدون تسجيل، ولا يُسجَّل شيء.",
    honest: "يخبر حاجب المتصل دائمًا أنه ذكاء اصطناعي، ولا يقول إلا ما اعتمده النشاط.",
    others: "جرّبه لنشاط آخر",
    back: "العودة للصفحة",
    start: "ابدأ موظف الاستقبال",
  },
} as const;

const SINGLE: Record<string, string> = { restaurants: "restaurant", clinics: "dental clinic", "home-services": "plumbing company", salons: "salon", masjids: "masjid" };

export function TryPage({ ind, locale }: { ind: Industry; locale: "en" | "ar" }) {
  const t = COPY[locale];
  const ar = locale === "ar";
  const base = ar ? "/ar" : "";
  const name = ar ? ind.ar.name : (SINGLE[ind.slug] ?? "business");
  const demos = INDUSTRIES.filter((i) => i.demo && i.slug !== ind.slug);
  return (
    <div lang={locale} dir={ar ? "rtl" : "ltr"} className="flex min-h-screen flex-col bg-carbon text-white">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-5 sm:px-8">
        <Link href={base || "/"} aria-label="HAJIB.AI" className="rounded p-1 focus-visible:outline-2 focus-visible:outline-teal-400">
          <Wordmark className="h-[18px] w-auto text-white" />
        </Link>
        <Link href={`${base}/for/${ind.slug}`} className="text-sm text-white/70 hover:text-white">{t.back}</Link>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-5 py-12 sm:px-8">
        <h1 className={ar ? "font-display-ar text-4xl font-bold leading-snug" : "text-5xl font-semibold tracking-[-0.04em]"}>{t.title}</h1>
        <p className="text-lg leading-relaxed text-white/75">{t.body.replace("{name}", name)}</p>
        <div className="rounded-[28px] border border-white/10 bg-white/[0.04] p-6 sm:p-8">
          <TestCall tone="dark" locale={locale} demo={ind.slug} label={t.title} />
        </div>
        <p className="text-sm text-white/60">{t.honest}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-white/60">{t.others}:</span>
          {demos.map((d) => (
            <Link key={d.slug} href={`${base}/try/${d.slug}`} className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-sm hover:bg-white/10">
              {ar ? d.ar.name : d.en.name}
            </Link>
          ))}
        </div>
        <Link href="/signup" className="mt-2 inline-flex h-12 w-fit items-center rounded-full bg-teal-500 px-6 font-semibold text-carbon hover:bg-teal-400">{t.start}</Link>
      </main>
    </div>
  );
}
