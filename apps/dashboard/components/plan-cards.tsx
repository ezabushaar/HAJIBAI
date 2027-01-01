import { dollars, PLANS, POPULAR, type PlanKey } from "@/lib/core/plans";
import type { Locale } from "@/lib/i18n/messages";

const COPY = {
  en: {
    names: { lite: "Lite", starter: "Starter", growth: "Growth", pro: "Pro" } as Record<PlanKey, string>,
    fits: {
      lite: "For a masjid, a solo trade or a quiet line.",
      starter: "For a small shop with a steady phone.",
      growth: "For busy businesses that live on the phone.",
      pro: "For high-volume lines, wholesalers and chains.",
    } as Record<PlanKey, string>,
    perMonth: "/ month",
    minutes: (n: number) => `${n.toLocaleString("en-US")} calls a month`,
    minutesNote: "Calls in and out together, up to 3 minutes a call on average. Calls under 10 seconds are free.",
    popular: "Recommended",
    included: "Every plan includes",
    features: [
      "English and Arabic, 24/7",
      "Answers from your own knowledge",
      "Messages, summaries and transcripts",
      "Transfers to your team",
      "Hajib calls customers back",
      "A local phone number",
    ],
    over: "Run out of calls? No surprise bill. Calls are still answered: Hajib takes a message. Move up a plan anytime.",
  },
  ar: {
    names: { lite: "البداية", starter: "الأساسية", growth: "النمو", pro: "الاحترافية" } as Record<PlanKey, string>,
    fits: {
      lite: "لمسجد أو صاحب مهنة أو خط هادئ.",
      starter: "لمحل صغير عنده مكالمات ثابتة.",
      growth: "للأنشطة المشغولة اللي تعيش على الهاتف.",
      pro: "للخطوط الكثيفة وتجار الجملة والفروع.",
    } as Record<PlanKey, string>,
    perMonth: "/ شهرياً",
    minutes: (n: number) => `${n} مكالمة شهرياً`,
    minutesNote: "المكالمات الواردة والصادرة معاً، بمعدل حتى 3 دقائق للمكالمة. المكالمات الأقصر من 10 ثوانٍ مجانية.",
    popular: "الخيار الأنسب",
    included: "كل الخطط تشمل",
    features: [
      "عربي وإنجليزي، ٢٤ ساعة",
      "يجاوب من معلوماتك أنت",
      "رسائل وملخصات ونصوص المكالمات",
      "تحويل المكالمة لفريقك",
      "حاجب يتصل بزبائنك ويرد عليهم",
      "رقم هاتف محلي",
    ],
    over: "خلصت المكالمات؟ بدون فواتير مفاجئة. المكالمات لا تزال يُرد عليها: حاجب يأخذ رسالة. ارفع خطتك متى شئت.",
  },
};

// The three plans side by side. `action` renders each plan's button (a sign-up link on the landing
// pages, a checkout form on the Billing page). `current` marks the plan already in use.
export function PlanCards({
  locale,
  tone = "light",
  action,
  current,
}: {
  locale: Locale;
  tone?: "light" | "dark";
  action: (plan: PlanKey) => React.ReactNode;
  current?: string | null;
}) {
  const t = COPY[locale];
  const dark = tone === "dark";
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((p) => {
          const featured = p.key === POPULAR;
          return (
            <article
              key={p.key}
              className={`relative flex flex-col rounded-3xl p-6 ${
                featured
                  ? "bg-[linear-gradient(160deg,#0b1015_55%,#007a69)] text-white ring-2 ring-teal-500"
                  : dark
                    ? "bg-white/[0.06] text-white ring-1 ring-white/15"
                    : "border border-line bg-white"
              }`}
            >
              {featured ? (
                <span className="absolute -top-3 start-6 rounded-full bg-teal-500 px-3 py-1 text-xs font-semibold text-carbon">{t.popular}</span>
              ) : null}
              <h3 className="text-lg font-semibold">{t.names[p.key]}</h3>
              <p className={`mt-1 text-sm ${featured || dark ? "text-white/70" : "text-neutral-600"}`}>{t.fits[p.key]}</p>
              <p className="mt-5 flex items-baseline gap-1.5">
                <span className="text-[2.5rem] font-semibold leading-none tracking-[-0.03em] tabular-nums" dir="ltr">{dollars(p.priceCents)}</span>
                <span className={`text-sm ${featured || dark ? "text-white/70" : "text-neutral-600"}`}>{t.perMonth}</span>
              </p>
              <p className="mt-4 text-[15px] font-medium">{t.minutes(p.calls)}</p>
              <p className={`text-xs ${featured || dark ? "text-white/60" : "text-neutral-500"}`}>{t.minutesNote}</p>
              <div className="mt-6 flex-1" />
              {current === p.key ? null : action(p.key)}
            </article>
          );
        })}
      </div>
      <div className={`rounded-3xl p-6 ${dark ? "bg-white/[0.06] text-white ring-1 ring-white/15" : "bg-[#f4f7f7]"}`}>
        <h3 className="text-[15px] font-semibold">{t.included}</h3>
        <ul className="mt-3 grid gap-x-6 gap-y-2 text-[15px] sm:grid-cols-2 lg:grid-cols-3">
          {t.features.map((f) => (
            <li key={f} className="flex items-start gap-2">
              <svg aria-hidden viewBox="0 0 24 24" className="mt-0.5 h-4 w-4 shrink-0 text-teal-500" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4.5 4.5L19 7" /></svg>
              {f}
            </li>
          ))}
        </ul>
        <p className={`mt-4 text-sm ${dark ? "text-white/70" : "text-neutral-600"}`}>{t.over}</p>
      </div>
    </div>
  );
}

export function planName(key: string | null | undefined, locale: Locale): string | null {
  return key === "starter" || key === "growth" || key === "pro" ? COPY[locale].names[key] : null;
}
