"use client";

import { useActionState, useState } from "react";
import { inviteStaff, resendInvite, type InviteState } from "@/app/actions/team";
import { Notice } from "@/components/notice";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnSmall, input, label } from "@/components/ui";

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

function Result({ state }: { state: InviteState }) {
  if (state.status === "error") return <Notice tone="bad">{ERRORS[state.code] ?? ERRORS.failed}</Notice>;
  if (state.status === "sent") return <Notice tone="ok">Invitation emailed to {state.email}. The link works for 7 days.</Notice>;
  if (state.status === "link") {
    return (
      <Notice tone="warn">
        <p>
          {WHY[state.why] ?? WHY.failed} Send this link to {state.email} yourself. It works for 7 days, once, and only for
          someone who signs in with that email address.
        </p>
        <CopyLink link={state.link} />
      </Notice>
    );
  }
  return null;
}

function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <input readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} className={`${input} min-w-0 flex-1 font-mono text-xs`} />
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
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

export function InviteForm() {
  const [state, action] = useActionState(inviteStaff, { status: "idle" } as InviteState);
  return (
    <div className="space-y-3">
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="invite-email" className={label}>Email</label>
          <input id="invite-email" name="email" type="email" required maxLength={254} autoComplete="off" placeholder="name@example.com" className={`${input} mt-1`} />
        </div>
        <SubmitButton className={btn} pendingText="Inviting...">Invite as staff</SubmitButton>
      </form>
      <Result state={state} />
    </div>
  );
}

export function ResendForm({ id }: { id: string }) {
  const [state, action] = useActionState(resendInvite, { status: "idle" } as InviteState);
  return (
    <div className="space-y-2">
      <form action={action}>
        <input type="hidden" name="id" value={id} />
        <SubmitButton className={btnSmall} pendingText="Sending...">Resend</SubmitButton>
      </form>
      <Result state={state} />
    </div>
  );
}
