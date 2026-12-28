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

// v6 settings row: a short line with the setting's name and its current state; the form opens in
// place when tapped. Long settings pages become a list you can scan, one thing open at a time.
export function SettingRow({ id, title, intro, state, tone = "idle", children }: { id: string; title: string; intro?: React.ReactNode; state: React.ReactNode; tone?: "on" | "idle" | "wait"; children?: React.ReactNode }) {
  return (
    <details id={id} className="group scroll-mt-20 border-b border-line last:border-b-0">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span id={`${id}-title`} className="block text-[16px] font-semibold text-ink">{title}</span>
          <span className={`mt-0.5 flex items-center gap-1.5 text-sm ${tone === "on" ? "text-mint-ink" : tone === "wait" ? "text-warning-text" : "text-neutral-600"}`}>
            {tone === "on" ? <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" /> : null}
            {state}
          </span>
        </span>
        <span aria-hidden className="text-xl text-neutral-400 transition-transform duration-200 group-open:rotate-90 rtl:-scale-x-100">›</span>
      </summary>
      <div className="pb-6 pt-1">
        {intro ? <p className="mb-4 max-w-2xl text-sm leading-relaxed text-neutral-600">{intro}</p> : null}
        {children}
      </div>
    </details>
  );
}

export function SettingGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-1 text-sm font-semibold text-neutral-600">{title}</h2>
      <div className="rounded-2xl border border-line bg-white px-5">{children}</div>
    </section>
  );
}
