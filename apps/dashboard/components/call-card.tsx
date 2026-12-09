import { pill } from "@/components/ui";
import type { LandingCopy, Locale } from "@/lib/landing-copy";

// The hero picture is the product: one call, as the dashboard would show it. Ripple rings stand
// behind it (the brand's "listening" graphic), and the voice bars are the one thing that moves.
const BARS = [3, 5, 4, 7, 6, 9, 12, 8, 14, 18, 11, 20, 24, 16, 26, 22, 28, 19, 24, 15, 21, 13, 17, 10, 14, 8, 11, 6, 9, 5, 7, 4, 5, 3];

export function CallCard({ copy, locale }: { copy: LandingCopy["card"]; locale: Locale }) {
  const ar = locale === "ar";
  return (
    <figure className="relative mx-auto w-full max-w-md">
      <svg aria-hidden viewBox="0 0 600 600" className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[150%] w-[150%] -translate-x-1/2 -translate-y-1/2" fill="none">
        {[70, 110, 150, 190, 230, 270, 296].map((r, i) => (
          <circle key={r} cx="300" cy="300" r={r} stroke="#CBD1D9" strokeWidth="1" opacity={0.9 - i * 0.12} />
        ))}
      </svg>
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(11,16,21,0.05),0_12px_32px_rgba(11,16,21,0.06)]">
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <span aria-hidden className="h-2 w-2 rounded-full bg-teal-500" />
            <span className="text-sm font-medium">{copy.incoming}</span>
            <span className="font-mono text-xs tabular-nums text-slate" dir="ltr">02:41</span>
          </div>
          <span className={pill.live}>{copy.live}</span>
        </div>
        <div className="space-y-3 px-4 py-4">
          <div className={ar ? "text-xs text-slate" : "font-mono text-[11px] text-slate"}>{copy.business}</div>
          <p className="me-auto w-fit max-w-[82%] rounded-lg bg-neutral-100 px-3 py-2 text-sm">{copy.caller}</p>
          <p className="ms-auto w-fit max-w-[82%] rounded-lg bg-carbon px-3 py-2 text-sm text-white">{copy.reply}</p>
          <div aria-hidden dir="ltr" className="flex h-8 items-center gap-[3px] pt-1">
            {BARS.map((h, i) => (
              <span
                key={i}
                className={`hj-voice-bar w-[3px] rounded-full ${i > 9 && i < 19 ? "bg-teal-700" : "bg-teal-500"}`}
                style={{ height: `${h}px`, animationDelay: `${(i % 9) * -0.18}s` }}
              />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-neutral-200 px-4 py-3">
          <span className={pill.success}>{copy.chips[0]}</span>
          <span className={pill.idle}>{copy.chips[1]}</span>
        </div>
      </div>
      <figcaption className={`mt-4 text-slate ${ar ? "text-xs" : "font-mono text-[11px]"}`}>{copy.caption}</figcaption>
    </figure>
  );
}
