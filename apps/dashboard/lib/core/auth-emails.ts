// The sign-in, password and invitation emails. Supabase sends these, not this app, so they live
// as HTML files in supabase/templates that are pasted into the Supabase dashboard (Authentication,
// Email Templates). They are built here from the same layout as every other HAJIB.AI email, and
// test/emails.test.ts fails if a file in supabase/templates falls behind this code.
//
// {{ .ConfirmationURL }} and {{ .Email }} are Supabase's own placeholders, filled in when it sends.
import { button, emailLayout, panel, section } from "./email-layout";

export type AuthEmailKind = "magic_link" | "confirmation" | "recovery" | "invite" | "email_change" | "reauthentication";

const LINK = "{{ .ConfirmationURL }}";

const fallback = section(
  `<div style="font-size:13px;line-height:1.6;color:#667085">If the button does not work, copy this link into your browser:<br><a href="${LINK}" style="color:#007a69;word-break:break-all">${LINK}</a></div>`,
  20,
);

type Spec = { subject: string; title: string; meta: string; preheader: string; buttonLabel?: string; body?: string; footnote: string };

const SPECS: Record<AuthEmailKind, Spec> = {
  magic_link: {
    subject: "Your HAJIB.AI sign-in link",
    title: "Sign in to HAJIB.AI",
    meta: "Press the button to sign in. The link works once and expires soon.",
    preheader: "Your sign-in link is inside. It works once.",
    buttonLabel: "Sign in",
    footnote: "You asked to sign in with this email address. If it was not you, ignore this email; nobody can sign in without the link.",
  },
  confirmation: {
    subject: "Confirm your email for HAJIB.AI",
    title: "Welcome to HAJIB.AI",
    meta: "Confirm your email and we will take you straight to setting up your receptionist.",
    preheader: "Confirm your email to start your free trial.",
    buttonLabel: "Confirm my email",
    body: section(panel("Next: write your answers, get a local number and hear your receptionist. Nothing reaches a caller until you approve it."), 20),
    footnote: "You get this email because this address was used to sign up for HAJIB.AI. If it was not you, ignore it.",
  },
  recovery: {
    subject: "Reset your HAJIB.AI password",
    title: "Reset your password",
    meta: "Press the button to choose a new password. The link works once and expires soon.",
    preheader: "Choose a new password for HAJIB.AI.",
    buttonLabel: "Choose a new password",
    footnote: "You asked to reset the password for this email address. If it was not you, ignore this email; your password stays the same.",
  },
  invite: {
    subject: "You are invited to join a team on HAJIB.AI",
    title: "You are invited to HAJIB.AI",
    meta: "A teammate added you to their business on HAJIB.AI. Accept to see calls, messages and your team phone.",
    preheader: "A teammate invited you. Accept to join.",
    buttonLabel: "Accept the invitation",
    footnote: "You get this email because a business on HAJIB.AI invited this address. If you were not expecting it, ignore it.",
  },
  email_change: {
    subject: "Confirm your new email for HAJIB.AI",
    title: "Confirm your new email",
    meta: "Press the button to use {{ .NewEmail }} to sign in to HAJIB.AI from now on.",
    preheader: "Confirm the change of your sign-in email.",
    buttonLabel: "Confirm the change",
    footnote: "You asked to change the email you sign in with. If it was not you, ignore this email and your sign-in email stays the same.",
  },
  reauthentication: {
    subject: "Your HAJIB.AI confirmation code",
    title: "Your confirmation code",
    meta: "Enter this code to confirm it is you.",
    preheader: "Your HAJIB.AI confirmation code is inside.",
    body: section(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="hb-panel-normal" bgcolor="#f4f7f7" style="background:#f4f7f7;border-radius:16px;padding:20px 16px;text-align:center;font-family:'Geist Mono',ui-monospace,'SF Mono',Menlo,Consolas,monospace;font-size:34px;font-weight:500;letter-spacing:0.28em;color:#0b1015">{{ .Token }}</td></tr></table>`,
      20,
    ),
    footnote: "You asked for a code to confirm a change to your account. If it was not you, ignore this email.",
  },
};

export const AUTH_EMAIL_KINDS = Object.keys(SPECS) as AuthEmailKind[];

export function authEmail(kind: AuthEmailKind): { subject: string; html: string } {
  const s = SPECS[kind];
  const html = emailLayout({
    preheader: s.preheader,
    eyebrow: "Your account",
    title: s.title,
    meta: s.meta,
    body: `${s.body ?? ""}${s.buttonLabel ? `${section(button(LINK, s.buttonLabel), 24)}${fallback}` : ""}`,
    footnote: s.footnote,
    siteUrl: "{{ .SiteURL }}",
  });
  return { subject: s.subject, html };
}
