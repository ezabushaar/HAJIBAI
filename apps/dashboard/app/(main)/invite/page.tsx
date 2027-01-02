import Link from "next/link";
import { sendLink, signOut } from "@/app/actions/auth";
import { acceptInvite } from "@/app/actions/team";
import { Wordmark } from "@/components/brand-mark";
import { Doorway } from "@/components/doorway";
import { HtmlLang } from "@/components/html-lang";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, input, label, link } from "@/components/ui";
import { hashInviteToken, invitePath } from "@/lib/core/invites";
import { ltr, type MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { confirmedEmail, inviteByTokenHash, type TokenInvite } from "@/lib/server/team";
import { fakeOn } from "@/lib/supabase/fake";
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

// Where an invitation link leads (design v6: brand panel on desktop, one form card). The person
// sees which team and role before signing in, signs in with the invited address, then joins. The
// role text is the same sentence the team page uses, so it reads identically in both places.
export default async function InvitePage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const hash = hashInviteToken(token);
  const { t } = await getT();
  const errorText = (code: string) => t.maybe(`join.error.${code}`) ?? ERRORS[code] ?? t("join.error.failed");
  const error = sp.error ? <p role="alert" className="hj-pop mt-5 rounded-xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{errorText(sp.error)}</p> : null;

  // Sample preview only (never in production): ?token=sample-<state> shows each screen.
  const sample = fakeOn() && token.startsWith("sample-") ? token.slice(7) : null;
  if (!hash && !sample) {
    return (
      <Shell title={t("join.badLink")} lead={t("join.badLinkBody")}>
        <Link href="/" className={`${btnQuiet} mt-8`}>{t("join.toHome")}</Link>
      </Shell>
    );
  }

  const supabase = await supabaseServer();
  const { data } = sample === "open" ? { data: { user: null } } : await supabase.auth.getUser();
  const email = data.user ? confirmedEmail(data.user) : null;
  const invite: TokenInvite = sample
    ? ["expired", "revoked", "used"].includes(sample)
      ? { state: sample as "expired" }
      : { state: "open", id: "x", orgName: "Bayt Grill", role: "admin", forThisUser: true }
    : await inviteByTokenHash(hash ?? "", email);

  if (invite.state !== "open") {
    const why = invite.state === "expired" ? "expired" : invite.state === "revoked" ? "revoked" : invite.state === "used" ? "used" : "invalid";
    return (
      <Shell title={t(`join.state.${why}.title` as MessageKey)} lead={t(`join.state.${why}.body` as MessageKey)}>
        <Link href={data.user ? "/dashboard" : "/login"} className={`${btnQuiet} mt-8`}>{data.user ? t("join.toDashboard") : t("auth.signIn")}</Link>
      </Shell>
    );
  }

  const roleCard = (
    <div className="mt-6 rounded-2xl bg-mint p-4">
      <div className="flex items-center gap-2 text-sm text-mint-ink">
        <span>{t("join.roleIs")}</span>
        <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-ink">{t(`team.role.${invite.role}`)}</span>
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-ink">{t(`team.can.${invite.role}`)}</p>
    </div>
  );

  if (!data.user) {
    return (
      <Shell title={t("join.joinOrg", { org: invite.orgName })} lead={t("join.signInBody")}>
        {roleCard}
        {sp.sent === "1" ? (
          <div role="status" className="hj-pop mt-6 rounded-2xl bg-mint p-4 text-sm text-mint-ink">
            <p className="font-semibold text-ink">{t("auth.sentTitle")}</p>
            <p className="mt-1">{t("join.checkEmail")}</p>
            <p className="mt-2">{t("rec.sent.spam")}</p>
          </div>
        ) : (
          <form action={sendLink} className="mt-6 space-y-4">
            <input type="hidden" name="next" value={invitePath(token)} />
            <div>
              <label htmlFor="email" className={label}>{t("notify.email")}</label>
              <input id="email" name="email" type="email" required autoComplete="email" dir="ltr" placeholder="you@example.com" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={`${btn} w-full`} pendingText={t("invite.sending")}>{t("join.emailLink")}</SubmitButton>
          </form>
        )}
        {error}
      </Shell>
    );
  }

  if (!invite.forThisUser) {
    return (
      <Shell title={t("join.wrongEmail")} lead={`${t("join.signedInAs", { email: ltr(data.user.email ?? "") })} ${errorText("other_email")}`}>
        <form action={signOut} className="mt-8">
          <SubmitButton className={btnQuiet} pendingText={t("join.signingOut")}>{t("nav.signOut")}</SubmitButton>
        </form>
      </Shell>
    );
  }
  const { data: member } = sample ? { data: null } : await supabase.from("memberships").select("organization_id").limit(1).maybeSingle();
  if (member) {
    return (
      <Shell title={t("join.alreadyOnTeam")} lead={errorText("has_org")}>
        <Link href="/dashboard" className={`${btnQuiet} mt-8`}>{t("join.toDashboard")}</Link>
      </Shell>
    );
  }
  return (
    <Shell title={t("join.joinOrg", { org: invite.orgName })} lead={t("join.signedInAs", { email: ltr(data.user.email ?? "") })}>
      {roleCard}
      <form action={acceptInvite} className="mt-6">
        <input type="hidden" name="token" value={token} />
        <SubmitButton className={`${btn} w-full`} pendingText={t("join.joining")}>{t("join.join")}</SubmitButton>
      </form>
      {error}
    </Shell>
  );
}

async function Shell({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  const { t, locale, dir } = await getT();
  return (
    <main lang={locale} dir={dir} className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <HtmlLang lang={locale} dir={dir} />
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit rounded p-1 focus-visible:outline-2 focus-visible:outline-teal-600" aria-label="HAJIB.AI">
          <Wordmark className="h-[18px] w-auto text-carbon" />
        </Link>
        <div className="hj-enter mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-[-0.03em]" dir="auto">{title}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-600" dir="auto">{lead}</p>
          {children}
          <p className="mt-8 text-sm text-neutral-600">
            {t("join.notExpecting")} <Link href="/" className={link}>{t("join.toHome")}</Link>
          </p>
        </div>
      </div>
      <aside aria-hidden className="relative hidden overflow-hidden bg-carbon lg:block">
        <div className="absolute inset-0 flex items-center justify-center">
          <Doorway size={160} bar="#0A1A1F" />
        </div>
        <p className="absolute inset-x-0 bottom-12 px-12 text-center text-lg font-medium text-white/80">{t("join.tagline")}</p>
      </aside>
    </main>
  );
}
