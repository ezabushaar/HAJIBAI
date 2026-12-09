// Grey blocks shown while a page's data loads, shaped like the page so nothing jumps.
export function PageSkeleton({ rows = 6, cards = 3 }: { rows?: number; cards?: number }) {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-48 rounded-md bg-neutral-200" />
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => <div key={i} className="h-24 rounded-xl bg-neutral-200/70" />)}
      </div>
      <div className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4">
        {Array.from({ length: rows }, (_, i) => <div key={i} className="h-5 rounded bg-neutral-200/70" style={{ width: `${90 - ((i * 13) % 35)}%` }} />)}
      </div>
    </div>
  );
}
