"use client";

import { useActionState } from "react";
import { makeSignInLink, type LinkState } from "@/app/actions/admin-tools";
import { btn, input, label } from "@/components/ui";

export function SignInLinkForm({ user, email }: { user: string; email: string }) {
  const [state, action, pending] = useActionState<LinkState, FormData>(makeSignInLink, {});
  if (state.link) {
    return (
      <div className="space-y-2">
        <label htmlFor="signin-link" className={label}>One-time link for {email}</label>
        <input id="signin-link" readOnly value={state.link} className={`${input} font-mono text-xs`} onFocus={(e) => e.currentTarget.select()} />
        <p className="text-xs text-neutral-600">It works once and expires after a short time (one hour unless the sign-in settings say otherwise). It is not shown again.</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="user" value={user} />
      <div>
        <label htmlFor="link-note" className={label}>Reason (kept in the audit trail)</label>
        <input id="link-note" name="note" required minLength={3} maxLength={500} className={`${input} mt-1`} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" value="yes" required className="mt-0.5 size-4" />
        <span>I will give this link only to {email}.</span>
      </label>
      {state.error ? <p role="alert" className="text-sm text-danger-text">{state.error}</p> : null}
      <button className={btn} disabled={pending}>{pending ? "Making..." : "Make sign-in link"}</button>
    </form>
  );
}
