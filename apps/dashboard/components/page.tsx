import { RowIcon, type RowIconName, type RowTone } from "@/components/row-icon";
import Link from "next/link";
import { btn } from "@/components/ui";

// The top of every dashboard page: one title, one line of what the page is for, optional actions.
export function PageHeader({ title, children, actions }: { title: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 sm:mb-8">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-3 text-[1.875rem] font-medium leading-tight tracking-[-0.035em] sm:text-[2.25rem] [&_span]:tracking-normal">{title}</h1>
        {children ? <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-neutral-600">{children}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

// What a page shows when it has nothing yet: what will appear here, and the one thing to do next.
export function EmptyState({ title, children, action }: { title: string; children: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-3xl border border-dashed border-[#d5dfdf] bg-canvas px-6 py-12 text-center">
      <span aria-hidden className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4v16M8 8v8M16 8v8M4 11v2M20 11v2" />
        </svg>
      </span>
      <h2 className="font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-neutral-600">{children}</p>
      {action ? (
        <Link href={action.href} className={`${btn} mt-5`}>
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

// A section inside a page: a heading, a line of explanation, then its content.
export function Section({ id, title, children, intro }: { id?: string; title: string; intro?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="scroll-mt-20">
      <h2 id={id ? `${id}-title` : undefined} className="text-xl font-medium tracking-[-0.02em]">{title}</h2>
      {intro ? <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-600">{intro}</p> : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}

// v6 settings row: an icon, the setting's name and its state; the form opens in place when tapped.
// Motion answers the tap (the row lifts, the panel slides in 220 ms); nothing moves on its own.
export function SettingRow({ id, title, intro, state, tone = "idle", icon, iconTone, children }: { id: string; title: React.ReactNode; intro?: React.ReactNode; state: React.ReactNode; tone?: "on" | "idle" | "wait"; icon?: RowIconName; iconTone?: RowTone; children?: React.ReactNode }) {
  return (
    <details id={id} className="hj-row group scroll-mt-20 border-b border-line last:border-b-0">
      <summary className="-mx-3 flex min-h-[4.5rem] cursor-pointer list-none items-center gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 [&::-webkit-details-marker]:hidden">
        {icon ? <RowIcon name={icon} tone={iconTone} /> : null}
        <span className="min-w-0 flex-1">
          <span id={`${id}-title`} className="block text-[16px] font-semibold text-ink">{title}</span>
          <StateChip tone={tone}>{state}</StateChip>
        </span>
        <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-[transform,background-color] duration-200 group-hover:bg-white group-open:rotate-90 rtl:-scale-x-100">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </span>
      </summary>
      <div className="hj-row-body pb-6 pt-1 sm:ps-14">
        {intro ? <p className="mb-4 max-w-2xl text-sm leading-relaxed text-neutral-600">{intro}</p> : null}
        {children}
      </div>
    </details>
  );
}

// The state under a setting's name: on (mint, with a dot), waiting (amber) or plain.
export function StateChip({ tone = "idle", children }: { tone?: "on" | "idle" | "wait"; children: React.ReactNode }) {
  return (
    <span className={`mt-1 inline-flex max-w-full items-center gap-1.5 rounded-full text-[13px] font-medium ${tone === "on" ? "bg-mint px-2 py-0.5 text-mint-ink" : tone === "wait" ? "bg-warning-subtle px-2 py-0.5 text-warning-text" : "text-neutral-600"}`}>
      {tone === "on" ? <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal-500" /> : tone === "wait" ? <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

export function SettingGroup({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {note ? <span className="text-sm text-neutral-600">{note}</span> : null}
      </div>
      <div className="rounded-2xl border border-line bg-white px-5">{children}</div>
    </section>
  );
}

// A settings row that goes to another page (same look as SettingRow, an arrow instead of opening).
export function LinkRow({ href, title, state, tone = "idle", icon, iconTone }: { href: string; title: React.ReactNode; state: React.ReactNode; tone?: "on" | "idle" | "wait"; icon?: RowIconName; iconTone?: RowTone }) {
  return (
    <Link href={href} className="group -mx-3 flex min-h-[4.5rem] items-center gap-4 rounded-xl border-b border-line px-3 py-3 transition-colors last:border-b-0 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
      {icon ? <RowIcon name={icon} tone={iconTone} /> : null}
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-semibold text-ink">{title}</span>
        <StateChip tone={tone}>{state}</StateChip>
      </span>
      <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 transition-[transform,background-color] duration-200 group-hover:translate-x-0.5 group-hover:bg-white rtl:-scale-x-100">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
      </span>
    </Link>
  );
}
