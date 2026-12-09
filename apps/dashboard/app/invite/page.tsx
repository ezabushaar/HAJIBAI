import Link from "next/link";
import { sendLink, signOut } from "@/app/actions/auth";
import { acceptInvite } from "@/app/actions/team";
import { Wordmark } from "@/components/brand-mark";
import { HtmlLang } from "@/components/html-lang";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, input, label, link, panel } from "@/components/ui";
import { hashInviteToken, invitePath } from "@/lib/core/invites";
import { ltr } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { confirmedEmail, inviteByTokenHash } from "@/lib/server/team";
import { supabaseServer } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("join.title") };
}

// English texts. The page shows them through join.error.*.
const ERRORS: Record<string, string> = {
  invalid: "This invitation has expired, was revoked or was already used. Ask the owner for a new one.",
  other_email: "This invitation is for a different email address. Sign out, then sign in with the address it was sent to.",
  has_org: "Your account already belongs to an organization. A person can belong to one organization.",
  unconfirmed: "Your email address is not confirmed yet. Use the sign-in link from your email first.",
  email: "Enter a valid email address.",
  rate: "A link was already sent to this address in the last minute. Check your inbox and spam folder.",
  failed: "That did not work. Try again in a moment.",
};

type Params = { token?: string; sent?: string; error?: string };

// Where an invitation link leads. The person signs in with the invited address, then joins.
export default async function InvitePage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const hash = hashInviteToken(token);
  const { t } = await getT();
  const errorText = (code: string) => t.maybe(`join.error.${code}`) ?? ERRORS[code] ?? t("join.error.failed");
  const error = sp.error ? <p role="alert" className="mt-3 text-sm text-danger-text">{errorText(sp.error)}</p> : null;

  if (!hash) {
    return (
      <Card title={t("join.badLink")}>
        <p className="mt-2 text-sm text-neutral-600">{t("join.badLinkBody")}</p>
      </Card>
    );
  }

  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return (
      <Card title={t("join.title")}>
        <p className="mt-2 text-sm text-neutral-600">{t("join.signInBody")}</p>
        {sp.sent === "1" ? (
          <p role="status" className="mt-5 rounded-md border border-success/30 bg-success-subtle p-3 text-sm text-success-text">
            {t("join.checkEmail")}
          </p>
        ) : (
          <form action={sendLink} className="mt-5 space-y-3">
            <input type="hidden" name="next" value={invitePath(token)} />
            <div>
              <label htmlFor="email" className={label}>{t("notify.email")}</label>
              <input id="email" name="email" type="email" required autoComplete="email" dir="ltr" placeholder="you@example.com" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={`${btn} w-full`} pendingText={t("invite.sending")}>{t("join.emailLink")}</SubmitButton>
          </form>
        )}
        {error}
      </Card>
    );
  }

  const email = confirmedEmail(data.user);
  const [invite, member] = await Promise.all([
    inviteByTokenHash(hash, email),
    supabase.from("memberships").select("organization_id").limit(1).maybeSingle(),
  ]);

  if (invite.state !== "open") {
    return (
      <Card title={t("join.cannotUse")}>
        <p className="mt-2 text-sm text-neutral-600">{errorText("invalid")}</p>
        <Link href="/dashboard" className={`${btnQuiet} mt-5`}>{t("join.toDashboard")}</Link>
      </Card>
    );
  }
  if (!invite.forThisUser) {
    return (
      <Card title={t("join.wrongEmail")}>
        <p className="mt-2 text-sm text-neutral-600">
          {t("join.signedInAs", { email: ltr(data.user.email ?? "") })} {errorText("other_email")}
        </p>
        <form action={signOut} className="mt-5">
          <SubmitButton className={btnQuiet} pendingText={t("join.signingOut")}>{t("nav.signOut")}</SubmitButton>
        </form>
      </Card>
    );
  }
  if (member.data) {
    return (
      <Card title={t("join.alreadyOnTeam")}>
        <p className="mt-2 text-sm text-neutral-600">{errorText("has_org")}</p>
        <Link href="/dashboard" className={`${btnQuiet} mt-5`}>{t("join.toDashboard")}</Link>
      </Card>
    );
  }
  return (
    <Card title={t("join.joinOrg", { org: invite.orgName })}>
      <p className="mt-2 text-sm text-neutral-600">{t("join.invitedAsStaff")}</p>
      <form action={acceptInvite} className="mt-5">
        <input type="hidden" name="token" value={token} />
        <SubmitButton className={btn} pendingText={t("join.joining")}>{t("join.join")}</SubmitButton>
      </form>
      {error}
    </Card>
  );
}

async function Card({ title, children }: { title: string; children: React.ReactNode }) {
  const { t, locale, dir } = await getT();
  return (
    <main className="mx-auto max-w-md px-6 py-16" lang={locale} dir={dir}>
      <HtmlLang lang={locale} dir={dir} />
      <Link href="/" className="mx-auto block w-fit p-1" aria-label="HAJIB.AI">
        <Wordmark className="h-5 w-auto text-carbon" />
      </Link>
      <div className={`${panel} mt-8 p-6`}>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]" dir="auto">{title}</h1>
        {children}
      </div>
      <p className="mt-4 text-sm text-neutral-600">
        {t("join.notExpecting")} <Link href="/" className={link}>{t("join.toHome")}</Link>
      </p>
    </main>
  );
}
