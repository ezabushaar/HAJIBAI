"use client";

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-lg border border-rule bg-sheet p-6">
      <h1 className="text-lg font-semibold">This page could not load</h1>
      <p className="mt-2 text-sm text-ink-soft">Nothing was changed. Try again, and if it keeps happening, sign out and back in.</p>
      <button onClick={reset} className="mt-4 rounded-md bg-pen px-4 py-2 text-sm font-medium text-white hover:bg-pen-deep">Try again</button>
    </div>
  );
}
