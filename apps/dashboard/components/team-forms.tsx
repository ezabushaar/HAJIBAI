"use client";

import { useActionState, useState } from "react";
import { inviteStaff, resendInvite, type InviteState } from "@/app/actions/team";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, label } from "@/components/ui";
import { ltr, translator, type Locale, type Translate } from "@/lib/i18n/messages";

// English texts. The forms show them through invite.error.* and invite.why.*.
const ERRORS: Record<string, string> = {
  owner: "Only an owner of the organization can do that.",
  email: "Enter a valid email address.",
  self: "That is your own address. You are already on the team.",
  full: "Your team has the most people allowed (25, open invitations included). Remove someone or revoke an invitation first.",
  rate: "This invitation was sent less than a minute ago. Wait a minute, then resend.",
  closed: "That invitation is no longer open.",
  failed: "That did not work. Try again.",
};

const WHY: Record<string, string> = {
  outbound_off: "Invitation emails are switched off on this site for now.",
  no_server_key: "Invitation emails are not set up on this site yet.",
  has_account: "This person already has an account, so the sign-up invitation email cannot be used.",
  failed: "The email could not be sent.",
};

function Result({ state, t }: { state: InviteState; t: Translate }) {
  if (state.status === "error") {
    return <Notice tone="bad">{t.maybe(`invite.error.${state.code}`) ?? ERRORS[state.code] ?? t("invite.error.failed")}</Notice>;
  }
  if (state.status === "sent") return <Notice tone="ok">{t("invite.sent", { email: ltr(state.email) })}</Notice>;
  if (state.status === "link") {
    return (
      <Notice tone="warn">
        <p>
          {t.maybe(`invite.why.${state.why}`) ?? WHY[state.why] ?? t("invite.why.failed")} {t("invite.sendYourself", { email: ltr(state.email) })}
        </p>
        <CopyLink link={state.link} t={t} />
      </Notice>
    );
  }
  return null;
}

function CopyLink({ link, t }: { link: string; t: Translate }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <input readOnly value={link} aria-label={t("invite.link")} dir="ltr" onFocus={(e) => e.currentTarget.select()} className={`${input} min-w-0 flex-1 font-mono text-xs`} />
      <button
        type="button"
        className={btnSmall}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? t("invite.copied") : t("invite.copy")}
      </button>
    </div>
  );
}

export function InviteForm({ locale = "en" }: { locale?: Locale }) {
  const t = translator(locale);
  const [state, action] = useActionState(inviteStaff, { status: "idle" } as InviteState);
  return (
    <div className="space-y-3">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="invite-email" className={label}>{t("notify.email")}</label>
          <input id="invite-email" name="email" type="email" required maxLength={254} autoComplete="off" dir="ltr" placeholder="name@example.com" className={`${input} mt-1`} />
        </div>
        <div>
          <label htmlFor="invite-role" className={label}>{t("team.roleLabel")}</label>
          <select id="invite-role" name="role" defaultValue="staff" className={`${input} mt-1 w-36`}>
            <option value="staff">{t("team.role.staff")}</option>
            <option value="admin">{t("team.role.admin")}</option>
          </select>
        </div>
        <SubmitButton className={btn} pendingText={t("invite.inviting")}>{t("invite.submit")}</SubmitButton>
      </form>
      <Result state={state} t={t} />
    </div>
  );
}

export function ResendForm({ id, locale = "en" }: { id: string; locale?: Locale }) {
  const t = translator(locale);
  const [state, action] = useActionState(resendInvite, { status: "idle" } as InviteState);
  return (
    <div className="space-y-2">
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton className={btnSmall} pendingText={t("invite.sending")}>{t("invite.resend")}</SubmitButton>
      </form>
      <Result state={state} t={t} />
    </div>
  );
}
