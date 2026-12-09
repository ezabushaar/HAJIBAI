"use client";

// A failure inside one admin page. The message is generic on purpose: details go to the server log.
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-6">
      <h1 className="text-lg font-semibold">This admin page could not load</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Nothing was changed. Try again. If it keeps failing, check the server logs{error.digest ? ` for reference ${error.digest}` : ""}.
      </p>
      <button onClick={reset} className="mt-4 rounded-md bg-carbon px-4 py-2 text-sm font-medium text-white hover:bg-graphite">Try again</button>
    </div>
  );
}
