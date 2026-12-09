import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { sendLink } from "@/app/actions/auth";
import { input, label, link } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const ERRORS: Record<string, string> = {
  email: "Enter a valid email address.",
  rate: "A link was already sent to this address in the last minute. Check your inbox and spam folder. You can ask for a new one in a minute.",
  failed: "The link could not be sent. Try again in a moment.",
  link: "That sign-in link has expired or was already used. Request a new one.",
};

// Sign in and sign up: the form on white, the brand's listening rings on the dark side.
export function AuthCard({ mode, sent, error }: { mode: "login" | "signup"; sent: boolean; error?: string }) {
  const signup = mode === "signup";
  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit rounded p-1 focus-visible:outline-2 focus-visible:outline-teal-600" aria-label="HAJIB.AI, home">
          <Wordmark className="h-[18px] w-auto text-carbon" />
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em]">{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">
            {signup
              ? "Enter your work email. We send a link that signs you in, with no password to remember."
              : "Enter your email and we send you a sign-in link."}
          </p>
          {sent ? (
            <div role="status" className="mt-8 rounded-2xl bg-teal-50 p-5 ring-1 ring-teal-200">
              <div className="flex items-center gap-2 font-semibold text-teal-900">
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 6h16v12H4zM4 7l8 6 8-6" />
                </svg>
                Check your email
              </div>
              <p className="mt-1 text-sm text-teal-900/80">The sign-in link is on its way. Open it on this device.</p>
            </div>
          ) : (
            <form action={sendLink} className="mt-8 space-y-4">
              <input type="hidden" name="from" value={mode} />
              <div>
                <label htmlFor="email" className={label}>Work email</label>
                <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@business.com" className={`${input} mt-1.5 h-12`} />
              </div>
              <SubmitButton
                className="inline-flex h-12 w-full items-center justify-center rounded-full bg-carbon text-[15px] font-medium text-white shadow-[0_8px_20px_-8px_rgba(11,16,21,0.5)] transition-colors hover:bg-graphite active:scale-[0.99] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                pendingText="Sending..."
              >
                Email me a sign-in link
              </SubmitButton>
            </form>
          )}
          {error ? <p role="alert" className="mt-4 rounded-xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{ERRORS[error] ?? ERRORS.failed}</p> : null}
          <p className="mt-8 text-sm text-neutral-600">
            {signup ? "Already set up? " : "New to HAJIB.AI? "}
            <Link href={signup ? "/login" : "/signup"} className={link}>{signup ? "Sign in" : "Create an account"}</Link>
          </p>
        </div>
      </div>
      <aside aria-hidden className="relative hidden overflow-hidden bg-carbon lg:block">
        <svg viewBox="0 0 600 600" fill="none" className="absolute left-1/2 top-1/2 h-[60rem] w-[60rem] -translate-x-1/2 -translate-y-1/2 text-teal-400/30">
          {[50, 95, 140, 185, 230, 275].map((r, i) => (
            <circle key={r} cx="300" cy="300" r={r} stroke="currentColor" strokeWidth="1" opacity={0.6 - i * 0.08} />
          ))}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex h-24 w-24 items-center justify-center gap-[4px] rounded-full bg-teal-500" dir="ltr">
            {[14, 26, 38, 26, 14].map((h, i) => (
              <span key={i} className="hj-voice-bar w-[5px] rounded-full bg-carbon" style={{ height: `${h}px`, animationDelay: `${i * -0.2}s` }} />
            ))}
          </div>
        </div>
        <p className="absolute inset-x-0 bottom-12 px-12 text-center text-lg font-medium text-white/80">Every call deserves an answer.</p>
      </aside>
    </main>
  );
}
