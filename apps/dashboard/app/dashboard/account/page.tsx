import { setPassword, signOut } from "@/app/actions/auth";
import { SavedNote } from "@/components/notice";
import { PageHeader } from "@/components/page";
import { PasswordField } from "@/components/password-field";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, panel } from "@/components/ui";
import type { MessageKey } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("account.title") };
}

// The signed-in person's own sign-in details: email, password, sign out.
export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sp = await searchParams;
  const { user } = await requireOrg();
  const { t, locale } = await getT();
  const pw = { showLabel: t("auth.show"), hideLabel: t("auth.hide") };
  const error = sp.error ? (t.maybe(`auth.error.${sp.error}` as MessageKey) ?? t("auth.error.failed")) : null;
  return (
    <div className="max-w-2xl space-y-5">
      <PageHeader title={t("account.title")}>{t("account.intro")}</PageHeader>
      <SavedNote code={sp.saved} locale={locale} />
      {error ? <p role="alert" className="hj-shake rounded-xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{error}</p> : null}
      <section className={`${panel} p-5 sm:p-6`}>
        <div className="text-sm text-neutral-600">{t("account.email")}</div>
        <div className="mt-0.5 font-medium" dir="ltr">{user.email}</div>
      </section>
      <section className={`${panel} p-5 sm:p-6`} aria-labelledby="pw-title">
        <h2 id="pw-title" className="text-[17px] font-semibold tracking-[-0.015em]">{t("account.passwordTitle")}</h2>
        <p className="mt-1 text-sm text-neutral-600">{t("account.passwordIntro")}</p>
        <form action={setPassword} className="mt-4 max-w-sm space-y-4">
          <input type="hidden" name="from" value="account" />
          <PasswordField id="password" name="password" label={t("auth.newPassword")} autoComplete="new-password" rule={t("auth.rule")} ruleMet={t("auth.ruleMet")} {...pw} />
          <PasswordField id="again" name="again" label={t("auth.again")} autoComplete="new-password" {...pw} />
          <SubmitButton className={btn} pendingText={t("common.saving")}>{t("auth.savePassword")}</SubmitButton>
        </form>
      </section>
      <section className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6`}>
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.015em]">{t("account.signOutTitle")}</h2>
          <p className="mt-1 text-sm text-neutral-600">{t("account.signOutIntro")}</p>
        </div>
        <form action={signOut}>
          <SubmitButton className={btnQuiet} pendingText="...">{t("account.signOut")}</SubmitButton>
        </form>
      </section>
    </div>
  );
}
