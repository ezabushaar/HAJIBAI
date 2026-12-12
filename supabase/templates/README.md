# Sign-in and account emails

Supabase sends these, not the app, so they have to be pasted into Supabase once. They use the same
look as every other HAJIB.AI email. They are built by `apps/dashboard/lib/core/auth-emails.ts`; do
not edit the HTML files by hand. After changing that file, run:

    WRITE_EMAILS=1 npx vitest run test/emails.test.ts

## Put them in Supabase

Supabase dashboard, Authentication, Emails (Templates). For each template, set the subject and
paste the whole HTML file as the body, then save.

| Supabase template | File | Subject |
| --- | --- | --- |
| Magic link | `magic_link.html` | Your HAJIB.AI sign-in link |
| Confirm signup | `confirmation.html` | Confirm your email for HAJIB.AI |
| Reset password | `recovery.html` | Reset your HAJIB.AI password |
| Invite user | `invite.html` | You are invited to join a team on HAJIB.AI |
| Change email address | `email_change.html` | Confirm your new email for HAJIB.AI |
| Reauthentication | `reauthentication.html` | Your HAJIB.AI confirmation code |

The subjects are also in `subjects.json`. `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .SiteURL }}`
and `{{ .NewEmail }}` are Supabase's own placeholders; Supabase fills them in when it sends.

Send yourself a sign-in link afterwards to check it arrives looking right.
