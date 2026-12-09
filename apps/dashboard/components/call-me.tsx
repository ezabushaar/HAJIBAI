"use client";

import { useState } from "react";

const ERRORS: Record<string, string> = {
  bad_number: "Enter a US or Canada number, like (317) 555-0101.",
  no_greeting: "Write a greeting first.",
  no_number: "Get a phone number first. Test calls come from your own number.",
  limit: "You have reached the test call limit for now. Try again later.",
  role: "Only owners and admins can do this.",
  not_configured: "Calling out is not switched on yet.",
  call_failed: "The call did not go through. Try again in a minute.",
};

// The receptionist rings your phone, so you hear exactly what a caller would.
export function CallMe() {
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "calling" | "ringing" | "error">("idle");
  const [error, setError] = useState("");

  async function call(e: React.FormEvent) {
    e.preventDefault();
    setState("calling");
    setError("");
    const res = await fetch("/api/test-call/phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(ERRORS[body.error] ?? ERRORS.call_failed);
      setState("error");
      return;
    }
    setState("ringing");
  }

  return (
    <form onSubmit={call} className="flex flex-wrap items-end gap-3">
      <div className="w-56">
        <label htmlFor="call-me" className="block text-sm font-medium text-carbon">Your phone number</label>
        <input
          id="call-me"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="(317) 555-0101"
          className="mt-1 w-full rounded-lg border border-neutral-400 bg-white px-3 py-2 text-[15px] focus:border-carbon focus:outline-2 focus:outline-offset-2 focus:outline-teal-600"
        />
      </div>
      <button
        type="submit"
        disabled={state === "calling"}
        className="inline-flex h-10 items-center rounded-full bg-carbon px-4 text-sm font-medium text-white hover:bg-graphite active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
      >
        {state === "calling" ? "Calling..." : "Call my phone"}
      </button>
      {state === "ringing" ? <p role="status" className="w-full text-sm text-teal-800">Your phone should ring in a few seconds. Answer it and talk like a customer would.</p> : null}
      {state === "error" ? <p role="status" className="w-full text-sm text-danger-text">{error}</p> : null}
    </form>
  );
}
