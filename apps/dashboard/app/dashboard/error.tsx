"use client";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6">
      <h1 className="text-lg font-semibold">This page could not load</h1>
      <p className="mt-2 text-sm text-neutral-600">Nothing was changed. Try again, and if it keeps happening, sign out and back in.</p>
      <button onClick={reset} className="mt-4 rounded-md bg-carbon px-4 py-2 text-sm font-medium text-white hover:bg-graphite">Try again</button>
    </div>
  );
}
