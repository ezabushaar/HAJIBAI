import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { sendLink } from "@/app/actions/auth";
import { btn, input, label, link, panel } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const ERRORS: Record<string, string> = {
  idle: "You were signed out of the admin panel after a period without activity. Sign in again.",
  email: "Enter a valid email address.",
  rate: "A link was already sent to this address in the last minute. Check your inbox and spam folder. You can ask for a new one in a minute.",
  failed: "The link could not be sent. Try again in a moment.",
  link: "That sign-in link has expired or was already used. Request a new one.",
};

export function AuthCard({ mode, sent, error }: { mode: "login" | "signup"; sent: boolean; error?: string }) {
  const signup = mode === "signup";
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <Link href="/" className="mx-auto block w-fit p-1" aria-label="HAJIB.AI">
        <Wordmark className="h-5 w-auto text-carbon" />
      </Link>
      <div className={`${panel} mt-8 p-6`}>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">{signup ? "Create your account" : "Sign in"}</h1>
        <p className="mt-2 text-sm text-neutral-600">
          {signup
            ? "Enter your work email. We send a link that signs you in, with no password to remember."
            : "Enter your email and we send you a sign-in link."}
        </p>
        {sent ? (
          <p role="status" className="mt-5 rounded-md border border-success/30 bg-success-subtle p-3 text-sm text-success-text">
            Check your email for the sign-in link. Open it on this device.
          </p>
        ) : (
          <form action={sendLink} className="mt-5 space-y-3">
            <input type="hidden" name="from" value={mode} />
            <div>
              <label htmlFor="email" className={label}>Email</label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={`${btn} w-full disabled:opacity-60`} pendingText="Sending...">Email me a sign-in link</SubmitButton>
          </form>
        )}
        {error ? <p role="alert" className="mt-3 text-sm text-danger-text">{ERRORS[error] ?? ERRORS.failed}</p> : null}
      </div>
      <p className="mt-4 text-sm text-neutral-600">
        {signup ? "Already set up? " : "New to HAJIB.AI? "}
        <Link href={signup ? "/login" : "/signup"} className={link}>{signup ? "Sign in" : "Create an account"}</Link>
      </p>
    </main>
  );
}
