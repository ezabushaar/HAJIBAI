import type { LandingCopy, Locale } from "@/lib/landing-copy";

// The page's one bold object: a phone message slip, filled in by the receptionist. Printed parts
// use the slip's own ink. Everything "written" is in ballpoint blue and a handwriting face.
export function Slip({ copy, locale }: { copy: LandingCopy["slip"]; locale: Locale }) {
  const hand = locale === "ar" ? "font-hand-ar text-[1.35rem] leading-snug" : "font-hand text-xl leading-snug";
  const rows: Array<[string, string, boolean]> = [
    [copy.to, copy.toValue, false],
    [copy.from, copy.fromValue, false],
    [copy.phone, copy.phoneValue, true],
    [copy.time, copy.timeValue, false],
  ];
  const checked = [true, true, false];
  const delay = (i: number) => ({ animationDelay: `${0.5 + i * 0.32}s` });
  return (
    <figure className="mx-auto w-full max-w-sm">
      <div className="relative">
        <div aria-hidden className="absolute inset-0 translate-x-2 translate-y-2 rotate-[2.2deg] rounded-[3px] bg-slip-edge" />
        <div className="relative -rotate-[1.4deg] rounded-[3px] bg-slip px-5 pb-4 pt-5 text-slip-ink">
          <div className="flex items-baseline justify-between border-b-2 border-slip-ink pb-2">
            <span className="text-lg font-semibold">{copy.title}</span>
            <span className="text-sm">Hajib</span>
          </div>
          <dl className="mt-3 space-y-2">
            {rows.map(([name, value, ltr], i) => (
              <div key={name} className="flex items-end gap-3 border-b border-dotted border-slip-ink/50 pb-1">
                <dt className="w-14 shrink-0 text-sm">{name}</dt>
                <dd className={`slip-line text-pen ${hand}`} style={delay(i)} dir={ltr ? "ltr" : undefined}>{value}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {copy.checks.map((name, i) => (
              <li key={name} className="flex items-center gap-1.5">
                <span className="relative inline-block h-4 w-4 border border-slip-ink">
                  {checked[i] ? (
                    <svg viewBox="0 0 20 20" className="slip-line absolute -left-0.5 -top-1.5 h-6 w-6 text-pen" style={delay(4)} aria-hidden>
                      <path d="M3 11.5c1.6 1.4 2.9 3 3.8 4.8C9.2 10.9 12.6 6.6 17.5 3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                    </svg>
                  ) : null}
                </span>
                <span>{name}</span>
                <span className="sr-only">{checked[i] ? "✓" : ""}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <div className="text-sm">{copy.message}</div>
            <p className={`slip-line mt-1 text-pen ${hand}`} style={delay(5)}>{copy.messageValue}</p>
          </div>
          <div className="mt-4 border-t border-slip-ink/40 pt-2 text-xs">{copy.signed}</div>
        </div>
      </div>
      <figcaption className="mt-5 text-sm text-ink-soft">{copy.caption}</figcaption>
    </figure>
  );
}
