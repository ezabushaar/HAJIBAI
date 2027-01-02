import Link from "next/link";
import type { ReactNode } from "react";

// Shared building blocks for the public site (master brief, Jan 2027). Light canvas is the main
// surface, ink is for the hero, the bilingual moment and the final call to action, teal is a
// short accent. One stroke icon set, 1.75 stroke, rounded caps.

export const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";
export const focusDark = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300";

const P = {
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  cal: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  transfer: "M17 3l4 4-4 4M21 7H9M7 21l-4-4 4-4M3 17h12",
  note: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20",
  plug: "M12 22v-5M9 8V2M15 8V2M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8z",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
  spark: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z",
  code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6",
  shield: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z",
  check: "M20 6 9 17l-5-5",
  arrow: "M5 12h14M13 6l6 6-6 6",
  play: "M7 4v16l13-8z",
  pause: "M7 4h4v16H7zM15 4h4v16h-4z",
  alert: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  shop: "M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6",
  box: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8",
  home: "M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  chevron: "M6 9l6 6 6-6",
  menu: "M4 6h16M4 12h16M4 18h16",
  x: "M18 6 6 18M6 6l12 12",
  forward: "M15 17l5-5-5-5M4 18v-2a4 4 0 0 1 4-4h12",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
} as const;
export type IconName = keyof typeof P;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName | string; className?: string }) {
  const d = (P as Record<string, string>)[name] ?? P.spark;
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1240px] px-5 sm:px-8 lg:px-12 ${className}`}>{children}</div>;
}

type Tone = "canvas" | "white" | "sand" | "ink" | "mint";
const TONE: Record<Tone, string> = {
  canvas: "bg-canvas text-ink",
  white: "bg-white text-ink",
  sand: "bg-sand text-ink",
  mint: "bg-mint text-ink",
  ink: "bg-ink text-white",
};
export function Section({ id, tone = "canvas", children, className = "" }: { id?: string; tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`scroll-mt-20 py-14 sm:py-18 lg:py-20 ${TONE[tone]} ${className}`}>
      <Container>{children}</Container>
    </section>
  );
}

// Headings. Arabic display text uses Alexandria, with no letter spacing and more line height.
export function display(locale: string) {
  return locale === "ar" ? "font-display-ar leading-[1.3] tracking-normal" : "tracking-[-0.045em] leading-[1.04]";
}
export function h2Class(locale: string) {
  return locale === "ar"
    ? "font-display-ar text-[28px] font-bold leading-[1.35] sm:text-[40px]"
    : "text-[30px] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[44px]";
}

export function SectionIntro({ locale, title, lead, dark = false, center = false, action }: { locale: string; title: string; lead?: string; dark?: boolean; center?: boolean; action?: ReactNode }) {
  return (
    <div className={`max-w-[760px] ${center ? "mx-auto text-center" : ""}`}>
      <h2 className={`${h2Class(locale)} text-balance`}>{title}</h2>
      {lead ? <p className={`mt-4 max-w-[65ch] text-[17px] leading-[1.6] sm:text-[19px] ${center ? "mx-auto" : ""} ${dark ? "text-[#B9C9C7]" : "text-slate"}`}>{lead}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

type BtnVariant = "primary" | "outline" | "quiet" | "ink" | "outlineDark";
const BTN: Record<BtnVariant, string> = {
  primary: `bg-teal-500 text-ink hover:bg-teal-400 ${focusDark}`,
  ink: `bg-ink text-white hover:bg-ink-2 ${focus}`,
  outline: `border border-ink/20 bg-white text-ink hover:border-ink/40 ${focus}`,
  outlineDark: `border border-white/30 text-white hover:border-white/60 hover:bg-white/5 ${focusDark}`,
  quiet: `text-teal-800 underline decoration-teal-800/30 underline-offset-4 hover:decoration-teal-800 ${focus}`,
};
export function LinkButton({ href, children, variant = "primary", size = "md", icon, className = "" }: { href: string; children: ReactNode; variant?: BtnVariant; size?: "md" | "lg"; icon?: IconName; className?: string }) {
  const sz = variant === "quiet" ? "min-h-11 px-0 text-[16px]" : size === "lg" ? "min-h-[52px] px-6 text-[17px]" : "min-h-11 px-5 text-[15px]";
  return (
    <Link href={href} className={`group inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-colors duration-150 ${sz} ${BTN[variant]} ${className}`}>
      {icon ? <Icon name={icon} className="h-[18px] w-[18px]" /> : null}
      {children}
    </Link>
  );
}

// What happened on a call. Label and icon, never color alone.
export type Outcome = "answered" | "requested" | "confirmed" | "attention" | "transfer" | "message" | "failed";
const OUT: Record<Outcome, { cls: string; icon: IconName }> = {
  answered: { cls: "bg-mint text-mint-ink", icon: "check" },
  requested: { cls: "bg-info-subtle text-info-text", icon: "clock" },
  confirmed: { cls: "bg-success-subtle text-success-text", icon: "check" },
  attention: { cls: "bg-warning-subtle text-warning-text", icon: "alert" },
  transfer: { cls: "bg-info-subtle text-info-text", icon: "transfer" },
  message: { cls: "bg-sand-2 text-sand-ink", icon: "note" },
  failed: { cls: "bg-danger-subtle text-danger-text", icon: "alert" },
};
export function OutcomeBadge({ kind, children }: { kind: Outcome; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-semibold ${OUT[kind].cls}`}>
      <Icon name={OUT[kind].icon} className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

// "Sample" label on every written example, so nothing reads as a real call.
export function SampleTag({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center rounded-md border border-current/20 px-2 py-0.5 text-[13px] font-medium opacity-80">{children}</span>;
}

export function FAQ({ items, locale }: { items: Array<[string, string]>; locale: string }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map(([q, a], i) => (
        <details key={q} className="group" open={i === 0}>
          <summary className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-semibold ${focus} [&::-webkit-details-marker]:hidden`}>
            <span dir="auto">{q}</span>
            <span aria-hidden className="text-teal-700 transition-transform duration-200 group-open:rotate-45 text-2xl leading-none">+</span>
          </summary>
          <p className={`pb-5 text-[16px] leading-[1.6] text-slate ${locale === "ar" ? "" : "max-w-[70ch]"}`} dir="auto">{a}</p>
        </details>
      ))}
    </div>
  );
}

// A limitation shown next to the action it affects, not hidden in a footer.
export function TrustNotice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-line bg-white p-4 sm:p-5">
      <span className="mt-0.5 text-teal-800"><Icon name="shield" /></span>
      <div>
        <p className="text-[15px] font-semibold text-ink">{title}</p>
        <div className="mt-1 text-[15px] leading-[1.55] text-slate">{children}</div>
      </div>
    </div>
  );
}

// Breadcrumb for deeper pages.
export function Crumbs({ items, dark = false }: { items: Array<[string, string?]>; dark?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={`text-[14px] ${dark ? "text-[#B9C9C7]" : "text-slate"}`}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map(([label, href], i) => (
          <li key={label} className="flex items-center gap-1.5">
            {i > 0 ? <span aria-hidden>/</span> : null}
            {href ? <Link href={href} className={`underline-offset-4 hover:underline ${dark ? focusDark : focus}`}>{label}</Link> : <span aria-current="page">{label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// Left-to-right island inside Arabic text: phone numbers, prices, emails, times.
export function Ltr({ children }: { children: ReactNode }) {
  return <bdi dir="ltr" className="tabular-nums">{children}</bdi>;
}
