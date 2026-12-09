import Link from "next/link";
import { AdminIcon, type AdminIconName } from "./icons";

// The admin panel's building blocks. One look for every page: a page header, cards with a
// titled header, stat tiles with an optional sparkline, and tables with a quiet header row.

export const card = "rounded-2xl border border-neutral-200/80 bg-white shadow-[0_1px_2px_rgba(11,16,21,0.04),0_1px_12px_-4px_rgba(11,16,21,0.06)]";
export const th = "px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.06em] text-neutral-500";
export const td = "px-4 py-3 align-middle";
export const thead = "border-b border-neutral-200 bg-neutral-25";
export const tbody = "divide-y divide-neutral-100";
export const trHover = "transition-colors hover:bg-neutral-25";
export const tableWrap = `${card} overflow-hidden`;
export const num = "tabular-nums";

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  back,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="mb-3 inline-flex items-center gap-1 text-[13px] text-neutral-500 transition-colors hover:text-carbon">
            <AdminIcon name="back" className="h-3.5 w-3.5" />
            {back.label}
          </Link>
        ) : null}
        {eyebrow ? <div className="mb-1.5 text-[12px] font-medium text-neutral-500">{eyebrow}</div> : null}
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em] text-carbon">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-neutral-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({
  title,
  description,
  action,
  children,
  className = "",
  flush = false,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={`${card} min-w-0 ${className}`}>
      {title ? (
        <div className="flex items-start justify-between gap-4 border-b border-neutral-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-carbon">{title}</h2>
            {description ? <p className="mt-0.5 text-[13px] text-neutral-500">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0 text-[13px]">{action}</div> : null}
        </div>
      ) : null}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

export function SectionTitle({ children, description, action }: { children: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-carbon">{children}</h2>
        {description ? <p className="mt-0.5 text-[13px] text-neutral-500">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0 text-[13px]">{action}</div> : null}
    </div>
  );
}

// A tiny line chart for a stat tile. Values only, no axes; the tile carries the number.
export function Sparkline({ values, tone = "teal", className = "h-10 w-full" }: { values: number[]; tone?: "teal" | "carbon" | "warning"; className?: string }) {
  if (values.length < 2) return null;
  const W = 120;
  const H = 36;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 2 - ((v - min) / span) * (H - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const stroke = tone === "teal" ? "#009a83" : tone === "warning" ? "#d97706" : "#0b1015";
  const id = `spark-${tone}`;
  return (
    <svg aria-hidden viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={className}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.18} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`${line} L${W} ${H} L0 ${H} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon,
  href,
  spark,
  tone = "teal",
  size = "md",
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: AdminIconName;
  href?: string;
  spark?: number[];
  tone?: "teal" | "carbon" | "warning";
  size?: "md" | "lg";
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-neutral-500">{label}</span>
        {icon ? (
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-50 text-neutral-500 ring-1 ring-inset ring-neutral-200/70">
            <AdminIcon name={icon} className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </div>
      <div className={`${num} mt-2 font-semibold tracking-[-0.03em] text-carbon ${size === "lg" ? "text-[32px] leading-none" : "text-[24px] leading-tight"}`}>{value}</div>
      {hint ? <div className="mt-1.5 text-[12px] leading-snug text-neutral-500">{hint}</div> : null}
      {spark && spark.length > 1 ? <Sparkline values={spark} tone={tone} className="mt-3 h-9 w-full" /> : null}
    </>
  );
  const cls = `${card} block p-4 ${href ? "transition-[border-color,box-shadow] hover:border-neutral-300 hover:shadow-[0_2px_16px_-6px_rgba(11,16,21,0.12)]" : ""}`;
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

export type Tone = "teal" | "success" | "warning" | "danger" | "neutral" | "info";
const TONES: Record<Tone, string> = {
  teal: "bg-teal-50 text-teal-800 ring-teal-200/70",
  success: "bg-success-subtle text-success-text ring-success/15",
  warning: "bg-warning-subtle text-warning-text ring-warning/20",
  danger: "bg-danger-subtle text-danger-text ring-danger/15",
  info: "bg-info-subtle text-info-text ring-info/15",
  neutral: "bg-neutral-100 text-neutral-700 ring-neutral-200",
};
const DOTS: Record<Tone, string> = {
  teal: "bg-teal-500",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-neutral-400",
};

export function Badge({ tone = "neutral", dot = true, children }: { tone?: Tone; dot?: boolean; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-[12px] font-medium ring-1 ring-inset ${TONES[tone]}`}>
      {dot ? <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${DOTS[tone]}`} /> : null}
      {children}
    </span>
  );
}

// A soft square with a business's initials, so long lists are easy to scan.
export function Monogram({ name, className = "h-8 w-8 text-[12px]" }: { name: string; className?: string }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] ?? "").join("").toUpperCase() || "?";
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const palettes = [
    "bg-teal-50 text-teal-800 ring-teal-200/70",
    "bg-info-subtle text-info-text ring-info/15",
    "bg-warning-subtle text-warning-text ring-warning/20",
    "bg-neutral-100 text-neutral-700 ring-neutral-200",
    "bg-success-subtle text-success-text ring-success/15",
  ];
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-lg font-semibold ring-1 ring-inset ${palettes[h % palettes.length]} ${className}`}>
      {letters}
    </span>
  );
}

export function Tabs({ items }: { items: Array<{ href: string; label: React.ReactNode; on: boolean }> }) {
  return (
    <nav className="flex w-fit items-center gap-0.5 rounded-lg bg-neutral-100/80 p-0.5 text-[13px] ring-1 ring-inset ring-neutral-200/60">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 font-medium transition-colors ${t.on ? "bg-white text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.08)]" : "text-neutral-500 hover:text-carbon"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

export function Empty({ title, children, icon = "check" }: { title: string; children?: React.ReactNode; icon?: AdminIconName }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-50 text-neutral-400 ring-1 ring-inset ring-neutral-200">
        <AdminIcon name={icon} className="h-5 w-5" />
      </span>
      <div className="mt-3 text-[14px] font-medium text-carbon">{title}</div>
      {children ? <div className="mt-1 max-w-sm text-[13px] text-neutral-500">{children}</div> : null}
    </div>
  );
}

// A thin bar split into parts, for "how many of each" at a glance.
export function SplitBar({ parts }: { parts: Array<{ label: string; value: number; className: string }> }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-100" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
        {total ? parts.map((p) => (p.value ? <span key={p.label} className={p.className} style={{ width: `${(p.value / total) * 100}%` }} /> : null)) : null}
      </div>
      <ul className="mt-4 grid grid-cols-2 gap-x-8 gap-y-2.5 text-[13px]">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-neutral-600">
              <span aria-hidden className={`h-2 w-2 rounded-sm ${p.className}`} />
              {p.label}
            </span>
            <span className={`${num} font-medium text-carbon`}>{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
