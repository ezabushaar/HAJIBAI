// A plain SVG bar chart, drawn on the server. One bar per day; several series stack.
// Every bar carries a <title>, so hovering shows the exact numbers, and the whole chart has a text
// summary for screen readers. No chart library, no client JavaScript.

export type Series = { key: string; name: string; className: string; swatch: string };
export type Point = { label: string; values: Record<string, number> };

const W = 640;
const H = 180;
const PAD = { top: 12, right: 8, bottom: 22, left: 36 };

function niceMax(v: number): number {
  if (v <= 4) return Math.max(1, v);
  const pow = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= v) return m * pow;
  return 10 * pow;
}

const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthLabel = (iso: string) =>
  new Date(`${iso.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

export function BarChart({ title, points, series, by = "day", unit = "", bare = false }: { title: string; points: Point[]; series: Series[]; by?: "day" | "month"; unit?: string; bare?: boolean }) {
  const shortDay = by === "month" ? monthLabel : dayLabel;
  const totals = points.map((p) => series.reduce((a, s) => a + (p.values[s.key] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = points.length ? innerW / points.length : innerW;
  const barW = Math.max(1, Math.min(24, slot * 0.7));
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const sum = totals.reduce((a, b) => a + b, 0);
  const first = points[0]?.label;
  const last = points[points.length - 1]?.label;
  const summary = `${title}: ${unit}${sum} in total from ${first ? shortDay(first) : ""} to ${last ? shortDay(last) : ""}, highest ${by} ${unit}${Math.max(0, ...totals)}.`;
  const ticks = [0, max / 2, max].filter((t, i, a) => a.indexOf(t) === i && Number.isInteger(t));

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        {bare ? <span className="sr-only">{title}</span> : <span className="text-sm font-medium">{title}</span>}
        {series.length > 1 ? (
          <span className="flex flex-wrap gap-3 text-xs text-neutral-600">
            {series.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span aria-hidden className={`inline-block size-2.5 rounded-sm ${s.swatch}`} />
                {s.name}
              </span>
            ))}
          </span>
        ) : null}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="mt-2 h-auto w-full">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-neutral-100" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="fill-neutral-400 text-[10px] tabular-nums">{unit}{t}</text>
          </g>
        ))}
        {points.map((p, i) => {
          const x = PAD.left + i * slot + (slot - barW) / 2;
          let base = 0;
          const tip = `${shortDay(p.label)}: ${series.map((s) => `${s.name} ${unit}${p.values[s.key] ?? 0}`).join(", ")}`;
          return (
            <g key={p.label}>
              <title>{tip}</title>
              <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH} className="fill-transparent" />
              {series.map((s) => {
                const v = p.values[s.key] ?? 0;
                if (!v) return null;
                const top = y(base + v);
                const h = y(base) - top;
                base += v;
                return <rect key={s.key} x={x} y={top} width={barW} height={Math.max(h, 0.5)} rx={1.5} className={s.className} />;
              })}
            </g>
          );
        })}
        {sum === 0 ? (
          <text x={PAD.left + innerW / 2} y={PAD.top + innerH / 2} textAnchor="middle" className="fill-neutral-500 text-[12px]">Nothing in this period</text>
        ) : null}
        {first ? <text x={PAD.left} y={H - 6} className="fill-neutral-500 text-[10px]">{shortDay(first)}</text> : null}
        {last && last !== first ? (
          <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-neutral-500 text-[10px]">{shortDay(last)}</text>
        ) : null}
      </svg>
    </figure>
  );
}
