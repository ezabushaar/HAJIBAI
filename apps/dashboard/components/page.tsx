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
    <div className="rounded-3xl border border-dashed border-[#d5dfdf] bg-[#f6f9f9] px-6 py-12 text-center">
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
