import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      <Link href="/" className="block w-fit p-1" aria-label="HAJIB.AI">
        <Wordmark className="h-[18px] w-auto text-carbon" />
      </Link>
      <h1 className="mt-10 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 rounded-md border border-warning/30 bg-warning-subtle p-3 text-sm text-warning-text">
        Draft. HAJIB.AI is in a private pilot, and this page has not been reviewed by a lawyer yet. It describes how the service works today and is not yet a binding agreement.
      </p>
      <div className="mt-8 space-y-6 leading-7 [&_h2]:text-lg [&_h2]:font-semibold [&_p]:mt-2 [&_p]:text-neutral-600">{children}</div>
    </main>
  );
}
