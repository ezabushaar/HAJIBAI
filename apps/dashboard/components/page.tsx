import Link from "next/link";
import { btn } from "@/components/ui";

// The top of every dashboard page: one title, one line of what the page is for, optional actions.
export function PageHeader({ title, children, actions }: { title: React.ReactNode; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-[-0.02em]">{title}</h1>
        {children ? <p className="mt-1 max-w-2xl text-sm text-neutral-600">{children}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

// What a page shows when it has nothing yet: what will appear here, and the one thing to do next.
export function EmptyState({ title, children, action }: { title: string; children: React.ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-lg border border-dashed border-neutral-300 px-6 py-10 text-center">
      <h2 className="font-semibold">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-sm text-neutral-600">{children}</p>
      {action ? (
        <Link href={action.href} className={`${btn} mt-4`}>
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
      <h2 id={id ? `${id}-title` : undefined} className="text-base font-semibold tracking-[-0.01em]">{title}</h2>
      {intro ? <p className="mt-1 max-w-2xl text-sm text-neutral-600">{intro}</p> : null}
      {children ? <div className="mt-3">{children}</div> : null}
    </section>
  );
}
