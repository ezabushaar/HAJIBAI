// Shared pieces so every public page uses the home page's look (Jan 2027):
// big headings, photos and real product screens, the three steps, the pricing picker and the dark CTA.
import Image from "next/image";
import type { ReactNode } from "react";
import { HomePricing, HomeSteps } from "@/components/site/home-plans";
import { Container, Crumbs, Icon, LinkButton, type IconName } from "@/components/site/ui";
import { CLAIMS } from "@/lib/site/claims";
import { localePath, type Locale } from "@/lib/site/nav";

export const h2Big = (l: Locale) => (l === "ar" ? "font-display-ar text-[30px] font-bold leading-[1.3] sm:text-[42px]" : "text-[32px] font-bold leading-[1.08] tracking-[-0.04em] sm:text-[46px]");
export const h1Big = (l: Locale) => (l === "ar" ? "font-display-ar text-[34px] font-bold leading-[1.25] sm:text-[50px]" : "text-[40px] font-bold leading-[1.02] tracking-[-0.045em] sm:text-[56px]");

export const INDUSTRY_PHOTO: Record<string, string> = {
  restaurants: "/home/photo-bakery.webp", "home-services": "/home/photo-plumber.webp", salons: "/home/photo-salon.webp",
  wholesale: "/home/photo-warehouse.webp", masjids: "/home/photo-masjid.webp", retail: "/home/photo-shop.webp",
};
export const INDUSTRY_ICON: Record<string, IconName> = {
  restaurants: "shop", "home-services": "home", salons: "cal", wholesale: "box", masjids: "users", retail: "shop",
  clinics: "shield", "auto-repair": "clock", "real-estate": "home", "law-firms": "book",
};

const W = {
  en: { start: "Start free trial", demo: "Try a live demo", end: "Let Hajib answer your next call.", illustration: "Illustrative scenario", sample: "Sample data" },
  ar: { start: "ابدأ تجربتك المجانية", demo: "جرّب مكالمة مباشرة", end: "دع حاجب يرد على مكالمتك التالية.", illustration: "مشهد توضيحي", sample: "بيانات تجريبية" },
};

// Hero used by every sub page. `art` goes on the right on desktop.
export function PageHero({ locale, title, lead, crumbs, art, actions = true, tone = "canvas", children }: {
  locale: Locale; title: string; lead: string; crumbs?: Array<[string, string?]>; art?: ReactNode; actions?: boolean; tone?: "canvas" | "sand"; children?: ReactNode;
}) {
  const w = W[locale];
  return (
    <section className={`${tone === "sand" ? "bg-sand" : "bg-canvas"} pb-14 pt-10 sm:pb-20 sm:pt-14`}>
      <Container>
        {crumbs ? <div className="mb-6"><Crumbs items={crumbs} /></div> : null}
        <div className={art ? "grid items-center gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14" : ""}>
          <div>
            <h1 className={`max-w-[20ch] text-balance ${h1Big(locale)}`}>{title}</h1>
            <p className="mt-5 max-w-[56ch] text-[18px] leading-[1.6] text-slate sm:text-[19px]">{lead}</p>
            {actions ? (
              <>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <LinkButton href={locale === "ar" ? "/ar/signup" : "/signup"} variant="ink" size="lg">{w.start}</LinkButton>
                  <LinkButton href={localePath(locale, "/demo")} variant="outline" size="lg" icon="play">{w.demo}</LinkButton>
                </div>
                <p className="mt-4 flex items-center gap-2 text-[15px] text-slate"><Icon name="check" className="h-4 w-4 text-teal-700" />{CLAIMS.trial[locale]}</p>
              </>
            ) : null}
            {children}
          </div>
          {art}
        </div>
      </Container>
    </section>
  );
}

// A real dashboard screenshot (fake data), framed like on the home page.
export function Shot({ src, alt, locale, priority }: { src: string; alt: string; locale: Locale; priority?: boolean }) {
  return (
    <figure>
      <div className="overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_30px_60px_-30px_rgba(10,26,31,0.45)]">
        <Image src={src} alt={alt} width={1500} height={1000} className="h-auto w-full" priority={priority} sizes="(min-width: 1024px) 600px, 100vw" />
      </div>
      <figcaption className="mt-3 text-[13px] text-slate">{W[locale].sample}</figcaption>
    </figure>
  );
}

// A generated illustration photo with an optional card on top.
export function Photo({ src, alt, locale, overlay, priority }: { src: string; alt: string; locale: Locale; overlay?: ReactNode; priority?: boolean }) {
  return (
    <figure className="relative">
      <div className="relative overflow-hidden rounded-[28px]">
        <Image src={src} alt={alt} width={1200} height={800} className="h-auto w-full object-cover" priority={priority} sizes="(min-width: 1024px) 600px, 100vw" />
        <span className="absolute start-3 top-3 rounded-full bg-black/45 px-2.5 py-0.5 text-[12px] font-medium text-white">{W[locale].illustration}</span>
      </div>
      {overlay ? <div className="relative -mt-16 px-4 sm:absolute sm:-bottom-8 sm:end-[-12px] sm:mt-0 sm:w-[70%] sm:px-0">{overlay}</div> : null}
    </figure>
  );
}

// Closing block used on every sub page: three steps, pricing picker, dark CTA.
export function SiteEnd({ locale, steps = true, pricing = true }: { locale: Locale; steps?: boolean; pricing?: boolean }) {
  const w = W[locale];
  const h2 = h2Big(locale);
  return (
    <>
      {steps ? <HomeSteps locale={locale} h2={h2} demoHref={localePath(locale, "/demo")} /> : null}
      {pricing ? <HomePricing locale={locale} h2={h2} compareHref={localePath(locale, "/pricing")} /> : null}
      <section className="bg-ink py-16 text-white sm:py-20">
        <Container className="text-center">
          <h2 className={`mx-auto max-w-[20ch] ${locale === "ar" ? "font-display-ar text-[34px] font-bold leading-[1.3] sm:text-[50px]" : "text-[38px] font-bold leading-[1.05] tracking-[-0.045em] sm:text-[56px]"}`}>{w.end}</h2>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <LinkButton href={locale === "ar" ? "/ar/signup" : "/signup"} size="lg">{w.start}</LinkButton>
            <LinkButton href={localePath(locale, "/demo")} size="lg" variant="outlineDark" icon="play">{w.demo}</LinkButton>
          </div>
          <p className="mt-4 text-[15px] text-[#B9C9C7]">{CLAIMS.trial[locale]}</p>
        </Container>
      </section>
    </>
  );
}
