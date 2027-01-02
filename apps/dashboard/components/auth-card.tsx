import { Doorway } from "@/components/doorway";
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

function Sent({ title, body, extra }: { title: string; body: string; extra?: React.ReactNode }) {
  return (
    <div role="status" className="hj-pop mt-8 rounded-2xl bg-mint p-5">
      <div className="flex items-center gap-3 font-semibold text-ink">
        <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-mint-ink">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16v12H4zM4 7l8 6 8-6" /></svg>
        </span>
        {title}
      </div>
      <p className="mt-2 text-[15px] text-mint-ink">{body}</p>
      {extra}
    </div>
  );
}

// Recovery screens (design v6): one clear state with what happened and the one thing to do next,
// instead of a red line over a form.
const RECOVERY: Record<string, { icon: string; title: MessageKey; body: MessageKey; action: MessageKey; href: (mode: AuthMode) => string }> = {
  link: { icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2", title: "rec.link.t", body: "rec.link.b", action: "rec.link.a", href: () => "/login?method=link" },
  rate: { icon: "M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z", title: "rec.rate.t", body: "rec.rate.b", action: "rec.rate.a", href: (m) => `/${m === "signup" ? "signup" : "login"}` },
  unconfirmed: { icon: "M4 6h16v12H4zM4 7l8 6 8-6", title: "rec.unconf.t", body: "rec.unconf.b", action: "rec.unconf.a", href: () => "/login?method=link" },
  closed: { icon: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4", title: "rec.closed.t", body: "rec.closed.b", action: "rec.closed.a", href: () => "/login" },
  help: { icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01", title: "rec.help.t", body: "rec.help.b", action: "rec.help.a", href: () => "/login" },
};

function Recovery({ code, mode, t }: { code: string; mode: AuthMode; t: ReturnType<typeof translator> }) {
  const r = RECOVERY[code];
  return (
    <div role="alert" className="hj-pop mt-8 rounded-2xl bg-sand p-5">
      <div className="flex items-center gap-3 font-semibold text-ink">
        <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-sand-ink">
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={r.icon} /></svg>
        </span>
        {t(r.title)}
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-sand-ink">{t(r.body)}</p>
      <Link href={r.href(mode)} className={`${primary} mt-4`}>{t(r.action)}</Link>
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
// What happens after signing up, in the order the product really runs (v3 signup).
const STEPS = {
  en: {
    title: "What happens after you sign up.",
    steps: [["Create your account", "The form on this page."], ["Confirm your email", "We send a link to the address you gave."], ["Teach it your business", "Greeting, hours and your common questions. It can read your website to start. You approve every answer."], ["Call it yourself", "Talk to it in your browser. Change anything you don't like."], ["Go live when you are ready", "Get a local number and forward your line to it. Nothing reaches callers before this step."]],
    trialLabel: "The trial:", trial: "14 days or 50 calls, whichever comes first. No card. Every feature included. After that, plans start at $19 a month for 40 calls.",
  },
  ar: {
    title: "ماذا يحدث بعد التسجيل.",
    steps: [["أنشئ حسابك", "النموذج في هذه الصفحة."], ["أكّد بريدك", "نرسل رابطًا إلى البريد الذي أدخلته."], ["عرّفه بنشاطك", "الترحيب والمواعيد وأكثر الأسئلة. يمكنه قراءة موقعك للبداية، وتوافق على كل إجابة."], ["كلّمه بنفسك", "من المتصفح، وعدّل ما لا يعجبك."], ["شغّله حين تكون جاهزًا", "خذ رقمًا محليًا وحوّل خطك إليه. لا يصل شيء إلى المتصلين قبل هذه الخطوة."]],
    trialLabel: "التجربة:", trial: "١٤ يومًا أو ٥٠ مكالمة، أيهما أسبق. بدون بطاقة، وكل الميزات مشمولة. بعدها تبدأ الخطط من 19 دولارًا شهريًا لـ٤٠ مكالمة.",
  },
} as const;

export function AuthCard({
  mode,
  method = "password",
  sent,
  confirm,
  error,
  locale = "en",
  intent,
  base = "",
}: {
  // "/ar" when rendered on the Arabic routes, so links between sign-in screens stay in Arabic.
  base?: string;
  // From the pricing or industry page: shown so the visitor sees their choice was kept.
  intent?: { plan?: string; planName?: string; industry?: string; query: string };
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
  const keep = intent?.query ?? "";
  const switchHref = (to: "password" | "link") => {
    const q = [to === "link" ? "method=link" : "", keep].filter(Boolean).join("&");
    return `${mode === "login" || mode === "signup" ? base : ""}/${mode}${q ? `?${q}` : ""}`;
  };

  let body: React.ReactNode;
  const recovery = error && RECOVERY[error] && mode !== "reset" ? error : null;
  if (recovery) {
    body = <Recovery code={recovery} mode={mode} t={t} />;
  } else if (mode === "signup" && confirm) {
    body = <Sent title={t("auth.confirmTitle")} body={t("auth.confirmBody")} />;
  } else if (sent) {
    body = (
      <Sent
        title={t("auth.sentTitle")}
        body={mode === "forgot" ? t("auth.resetSentBody") : t("auth.sentBody")}
        extra={
          <p className="mt-3 text-sm text-mint-ink">
            {t("rec.sent.spam")}{" "}
            <Link href={mode === "forgot" ? "/forgot" : `/${mode}?method=link`} className="font-medium underline underline-offset-2">{t("rec.sent.again")}</Link>
          </p>
        }
      />
    );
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
            <span className="flex flex-wrap justify-end gap-x-4">
              <Link href={`${base}/login?error=help`} className={`${link} text-sm`}>{t("rec.help.link")}</Link>
              <Link href="/forgot" className={`${link} text-sm`}>{t("auth.forgotLink")}</Link>
            </span>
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
        <Link href={base || "/"} className="w-fit rounded p-1 focus-visible:outline-2 focus-visible:outline-teal-600" aria-label={t("auth.home")}>
          <Wordmark className="h-[18px] w-auto text-carbon" />
        </Link>
        <div key={`${mode}-${method}`} className="hj-enter mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em]">{t(titles[mode])}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-600">{t(intros[mode])}</p>
          {mode === "signup" && intent?.planName && !sent && !confirm ? (
            <p className="mt-5 rounded-xl border border-teal-600/30 bg-mint px-4 py-3 text-[15px] text-mint-ink">
              {locale === "ar" ? `اخترت خطة ${intent.planName}. لا يُخصم شيء أثناء التجربة، وتختار خطتك حين تنتهي.` : `Interested in ${intent.planName}. No charge during the trial. You choose your plan when it ends.`}
            </p>
          ) : null}
          {errorText && !recovery ? <p role="alert" className="hj-pop mt-6 rounded-xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{errorText}</p> : null}
          {body}
          {mode === "signup" && !sent && !confirm ? (
            <p className="mt-4 text-[14px] leading-relaxed text-neutral-600">
              {locale === "ar" ? "اقرأ " : "Read the "}
              <Link href="/legal/terms" className={link}>{locale === "ar" ? "الشروط" : "Terms"}</Link>
              {locale === "ar" ? " و" : " and "}
              <Link href="/legal/privacy" className={link}>{locale === "ar" ? "الخصوصية" : "Privacy notice"}</Link>
              {locale === "ar" ? ". هي مسودات خلال المرحلة التجريبية وستُحدَّث قبل الإطلاق العام." : ". They are drafts during the pilot and will be updated before general release."}
            </p>
          ) : null}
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
            <Link href={mode === "login" ? `${base}/signup${keep ? `?${keep}` : ""}` : `${base}/login${keep ? `?${keep}` : ""}`} className={link}>
              {mode === "login" ? t("auth.createLink") : mode === "signup" ? t("auth.signIn") : t("auth.backToSignIn")}
            </Link>
          </p>
        </div>
      </div>
      {mode === "signup" ? (
        <aside className="bg-carbon px-6 py-12 text-white sm:px-12 lg:flex lg:flex-col lg:justify-center">
          <h2 className="max-w-md text-[2rem] font-bold leading-[1.1] tracking-[-0.03em]">{STEPS[locale].title}</h2>
          <ol className="mt-8 flex max-w-md flex-col gap-6 border-s-2 border-teal-400/45 ps-6">
            {STEPS[locale].steps.map(([a, b], i) => (
              <li key={a} className="relative">
                <span aria-hidden className={`absolute -start-[34px] top-1 h-4 w-4 rounded-full border-2 border-teal-400 ${i === 0 ? "bg-teal-400" : "bg-carbon"}`} />
                <b className="text-lg">{a}</b>
                <p className="mt-1 text-[15px] leading-relaxed text-white/70">{b}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-md rounded-2xl bg-white/[0.06] p-5 text-[15px] leading-relaxed text-white/75"><b className="text-white">{STEPS[locale].trialLabel}</b> {STEPS[locale].trial}</p>
        </aside>
      ) : null}
      <aside aria-hidden className={`relative hidden overflow-hidden bg-carbon ${mode === "signup" ? "" : "lg:block"}`}>
        {/* v6: the doorway, still. Nothing loops on the sign-in page. */}
        <div className="absolute inset-0 flex items-center justify-center">
          <Doorway size={160} bar="#0A1A1F" />
        </div>
        <p className="absolute inset-x-0 bottom-12 px-12 text-center text-lg font-medium text-white/80">{t("auth.tagline")}</p>
      </aside>
    </main>
  );
}
