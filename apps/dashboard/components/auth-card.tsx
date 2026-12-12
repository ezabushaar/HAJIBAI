import Link from "next/link";
import { Wordmark } from "@/components/brand-mark";
import { HtmlLang } from "@/components/html-lang";
import { sendLink, sendPasswordReset, setPassword, signInWithGoogle, signInWithPassword, signUpWithPassword } from "@/app/actions/auth";
import { PasswordField } from "@/components/password-field";
import { input, label, link } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { translator, type Locale, type MessageKey } from "@/lib/i18n/messages";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

const primary =
  "inline-flex h-12 w-full items-center justify-center rounded-full bg-carbon text-[15px] font-medium text-white shadow-[0_8px_20px_-8px_rgba(11,16,21,0.5)] transition-[background-color,transform] hover:bg-graphite active:scale-[0.99] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";

function Sent({ title, body }: { title: string; body: string }) {
  return (
    <div role="status" className="hj-pop mt-8 rounded-2xl bg-teal-50 p-5 ring-1 ring-teal-200">
      <div className="flex items-center gap-2 font-semibold text-teal-900">
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6h16v12H4zM4 7l8 6 8-6" />
        </svg>
        {title}
      </div>
      <p className="mt-1 text-sm text-teal-900/80">{body}</p>
    </div>
  );
}

// Asked first on sign-up, so the person is a lead even if they stop before confirming the email.
function SignupFields({ t }: { t: ReturnType<typeof translator> }) {
  return (
    <>
      <div>
        <label htmlFor="business_name" className={label}>{t("auth.businessName")}</label>
        <input id="business_name" name="business_name" required minLength={2} maxLength={80} autoComplete="organization" dir="auto" className={`${input} mt-1.5 h-12`} />
      </div>
      <div>
        <label htmlFor="phone" className={label}>{t("auth.mobile")}</label>
        <input id="phone" name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="(317) 555-0142" dir="ltr" className={`${input} mt-1.5 h-12`} />
      </div>
    </>
  );
}

function EmailField({ t }: { t: ReturnType<typeof translator> }) {
  return (
    <div>
      <label htmlFor="email" className={label}>{t("auth.email")}</label>
      <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@business.com" className={`${input} mt-1.5 h-12`} dir="ltr" />
    </div>
  );
}

// Sign in, create an account, forgot password and set a new password: the form on white, the
// brand's listening rings on the dark side. Password is the default; an emailed link is the other way.
export function AuthCard({
  mode,
  method = "password",
  sent,
  confirm,
  error,
  locale = "en",
}: {
  mode: AuthMode;
  method?: "password" | "link";
  sent?: boolean;
  confirm?: boolean;
  error?: string;
  locale?: Locale;
}) {
  const t = translator(locale);
  const pw = { showLabel: t("auth.show"), hideLabel: t("auth.hide") };
  const errorText = error ? (t.maybe(`auth.error.${error}` as MessageKey) ?? t("auth.error.failed")) : null;
  const titles: Record<AuthMode, MessageKey> = { login: "auth.loginTitle", signup: "auth.signupTitle", forgot: "auth.forgotTitle", reset: "auth.resetTitle" };
  const intros: Record<AuthMode, MessageKey> = {
    login: method === "link" ? "auth.loginLinkIntro" : "auth.loginIntro",
    signup: method === "link" ? "auth.signupLinkIntro" : "auth.signupIntro",
    forgot: "auth.forgotIntro",
    reset: "auth.resetIntro",
  };
  const switchHref = (to: "password" | "link") => `/${mode}${to === "link" ? "?method=link" : ""}`;

  let body: React.ReactNode;
  if (mode === "signup" && confirm) {
    body = <Sent title={t("auth.confirmTitle")} body={t("auth.confirmBody")} />;
  } else if (sent) {
    body = <Sent title={t("auth.sentTitle")} body={mode === "forgot" ? t("auth.resetSentBody") : t("auth.sentBody")} />;
  } else if (mode === "reset") {
    body = (
      <form action={setPassword} className="mt-8 space-y-4">
        <input type="hidden" name="from" value="reset" />
        <PasswordField id="password" name="password" label={t("auth.newPassword")} autoComplete="new-password" rule={t("auth.rule")} ruleMet={t("auth.ruleMet")} {...pw} />
        <PasswordField id="again" name="again" label={t("auth.again")} autoComplete="new-password" {...pw} />
        <SubmitButton className={primary} pendingText={t("common.saving")}>{t("auth.savePassword")}</SubmitButton>
      </form>
    );
  } else if (mode === "forgot") {
    body = (
      <form action={sendPasswordReset} className="mt-8 space-y-4">
        <EmailField t={t} />
        <SubmitButton className={primary} pendingText={t("auth.sending")}>{t("auth.sendReset")}</SubmitButton>
      </form>
    );
  } else if (method === "link") {
    body = (
      <form action={sendLink} className="mt-8 space-y-4">
        <input type="hidden" name="from" value={mode} />
        {mode === "signup" ? <SignupFields t={t} /> : null}
        <EmailField t={t} />
        <SubmitButton className={primary} pendingText={t("auth.sending")}>{t("auth.sendLink")}</SubmitButton>
      </form>
    );
  } else {
    const signup = mode === "signup";
    body = (
      <form action={signup ? signUpWithPassword : signInWithPassword} className="mt-8 space-y-4">
        {signup ? <SignupFields t={t} /> : null}
        <EmailField t={t} />
        <PasswordField
          id="password"
          name="password"
          label={t("auth.password")}
          autoComplete={signup ? "new-password" : "current-password"}
          rule={signup ? t("auth.rule") : undefined}
          ruleMet={signup ? t("auth.ruleMet") : undefined}
          {...pw}
        />
        {!signup ? (
          <div className="-mt-1 text-end">
            <Link href="/forgot" className={`${link} text-sm`}>{t("auth.forgotLink")}</Link>
          </div>
        ) : null}
        <SubmitButton className={primary} pendingText={signup ? t("auth.creating") : t("auth.signingIn")}>
          {signup ? t("auth.create") : t("auth.signIn")}
        </SubmitButton>
      </form>
    );
  }

  const showSwitch = (mode === "login" || mode === "signup") && !sent && !confirm;
  const google = showSwitch && process.env.GOOGLE_SIGN_IN === "on";
  return (
    <main lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <HtmlLang lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} />
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit rounded p-1 focus-visible:outline-2 focus-visible:outline-teal-600" aria-label={t("auth.home")}>
          <Wordmark className="h-[18px] w-auto text-carbon" />
        </Link>
        <div key={`${mode}-${method}`} className="hj-enter mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em]">{t(titles[mode])}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">{t(intros[mode])}</p>
          {errorText ? <p role="alert" className="hj-shake mt-6 rounded-xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{errorText}</p> : null}
          {body}
          {showSwitch ? (
            <div className="mt-6">
              <div className="flex items-center gap-3 text-xs text-neutral-500">
                <span className="h-px flex-1 bg-neutral-200" />
                {t("auth.or")}
                <span className="h-px flex-1 bg-neutral-200" />
              </div>
              {google ? (
                <form action={signInWithGoogle} className="mt-4">
                  <input type="hidden" name="from" value={mode} />
                  <SubmitButton
                    className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-neutral-300 bg-white text-sm font-medium text-carbon transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                    pendingText={t("auth.redirecting")}
                  >
                    <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]">
                      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z" />
                      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
                      <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z" />
                      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
                    </svg>
                    {t("auth.google")}
                  </SubmitButton>
                </form>
              ) : null}
              <Link
                href={switchHref(method === "link" ? "password" : "link")}
                className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-full border border-neutral-300 text-sm font-medium text-carbon transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              >
                {method === "link" ? t("auth.usePassword") : t("auth.useLink")}
              </Link>
            </div>
          ) : null}
          <p className="mt-8 text-sm text-neutral-600">
            {mode === "signup" ? t("auth.haveAccount") : mode === "login" ? t("auth.newHere") : null}{" "}
            <Link href={mode === "login" ? "/signup" : "/login"} className={link}>
              {mode === "login" ? t("auth.createLink") : mode === "signup" ? t("auth.signIn") : t("auth.backToSignIn")}
            </Link>
          </p>
        </div>
      </div>
      <aside aria-hidden className="relative hidden overflow-hidden bg-carbon lg:block">
        <svg viewBox="0 0 600 600" fill="none" className="hj-breathe absolute left-1/2 top-1/2 h-[60rem] w-[60rem] -translate-x-1/2 -translate-y-1/2 text-teal-400/30">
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
        <p className="absolute inset-x-0 bottom-12 px-12 text-center text-lg font-medium text-white/80">{t("auth.tagline")}</p>
      </aside>
    </main>
  );
}
