import { setPassword, signOut } from "@/app/actions/auth";
import { SavedNote } from "@/components/notice";
import { PageHeader, SettingGroup, SettingRow } from "@/components/page";
import { OpenFromHash } from "@/components/open-from-hash";
import { RowIcon } from "@/components/row-icon";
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
    <div className="max-w-2xl space-y-6">
      <PageHeader title={t("account.title")}>{t("account.intro")}</PageHeader>
      <SavedNote code={sp.saved} locale={locale} />
      {error ? <p role="alert" className="hj-shake rounded-xl bg-danger-subtle px-4 py-3 text-sm text-danger-text">{error}</p> : null}
      <OpenFromHash />
      <SettingGroup title={t("account.title")}>
        <div className="-mx-3 flex min-h-[4.5rem] items-center gap-4 border-b border-line px-3 py-3">
          <RowIcon name="mail" tone="blue" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">{t("account.email")}</span>
            <span className="mt-1 block truncate text-[13px] font-medium text-neutral-600" dir="ltr">{user.email}</span>
          </span>
        </div>
        <SettingRow id="password" icon="key" iconTone="ink" title={t("account.passwordTitle")} intro={t("account.passwordIntro")} state={t("account.pwState")}>
          <form action={setPassword} className="max-w-sm space-y-4">
            <input type="hidden" name="from" value="account" />
            <PasswordField id="password" name="password" label={t("auth.newPassword")} autoComplete="new-password" rule={t("auth.rule")} ruleMet={t("auth.ruleMet")} {...pw} />
            <PasswordField id="again" name="again" label={t("auth.again")} autoComplete="new-password" {...pw} />
            <SubmitButton className={btn} pendingText={t("common.saving")}>{t("auth.savePassword")}</SubmitButton>
          </form>
        </SettingRow>
        <div className="-mx-3 flex min-h-[4.5rem] flex-wrap items-center gap-4 px-3 py-3">
          <RowIcon name="block" tone="ink" />
          <span className="min-w-0 flex-1">
            <span className="block text-[16px] font-semibold text-ink">{t("account.signOutTitle")}</span>
            <span className="mt-1 block text-[13px] font-medium text-neutral-600">{t("account.signOutIntro")}</span>
          </span>
          <form action={signOut}>
            <SubmitButton className={btnQuiet} pendingText="...">{t("account.signOut")}</SubmitButton>
          </form>
        </div>
      </SettingGroup>
    </div>
  );
}
