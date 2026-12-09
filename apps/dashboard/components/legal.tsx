import Link from "next/link";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="flex items-baseline gap-2">
        <span className="text-xl font-semibold tracking-tight">Hajib</span>
        <span className="text-lg text-ink-soft" lang="ar">حاجب</span>
      </Link>
      <h1 className="mt-10 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 rounded-md border border-warn/30 bg-warn/5 p-3 text-sm text-warn">
        Draft. Hajib is in a private pilot, and this page has not been reviewed by a lawyer yet. It describes how the service works today and is not yet a binding agreement.
      </p>
      <div className="mt-8 space-y-6 leading-7 [&_h2]:text-lg [&_h2]:font-semibold [&_p]:mt-2 [&_p]:text-ink-soft">{children}</div>
    </main>
  );
}
