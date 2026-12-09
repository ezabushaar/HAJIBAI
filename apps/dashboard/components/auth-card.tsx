import Link from "next/link";
import { sendLink } from "@/app/actions/auth";
import { btn, input, label, link, panel } from "@/components/ui";

const ERRORS: Record<string, string> = {
  email: "Enter a valid email address.",
  rate: "Too many links requested. Wait a few minutes, then try again.",
  failed: "The link could not be sent. Try again in a moment.",
  link: "That sign-in link has expired or was already used. Request a new one.",
};

export function AuthCard({ mode, sent, error }: { mode: "login" | "signup"; sent: boolean; error?: string }) {
  const signup = mode === "signup";
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <Link href="/" className="flex items-baseline gap-2">
        <span className="text-xl font-semibold tracking-tight">Hajib</span>
        <span className="text-lg text-ink-soft" lang="ar">حاجب</span>
      </Link>
      <div className={`${panel} mt-8 p-6`}>
        <h1 className="text-2xl font-semibold tracking-tight">{signup ? "Create your account" : "Sign in"}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {signup
            ? "Enter your work email. We send a link that signs you in, with no password to remember."
            : "Enter your email and we send you a sign-in link."}
        </p>
        {sent ? (
          <p role="status" className="mt-5 rounded-md border border-ok/30 bg-ok/5 p-3 text-sm text-ok">
            Check your email for the sign-in link. Open it on this device.
          </p>
        ) : (
          <form action={sendLink} className="mt-5 space-y-3">
            <input type="hidden" name="from" value={mode} />
            <div>
              <label htmlFor="email" className={label}>Email</label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={`${input} mt-1`} />
            </div>
            <button className={`${btn} w-full`}>Email me a sign-in link</button>
          </form>
        )}
        {error ? <p role="alert" className="mt-3 text-sm text-bad">{ERRORS[error] ?? ERRORS.failed}</p> : null}
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        {signup ? "Already set up? " : "New to Hajib? "}
        <Link href={signup ? "/login" : "/signup"} className={link}>{signup ? "Sign in" : "Create an account"}</Link>
      </p>
    </main>
  );
}
