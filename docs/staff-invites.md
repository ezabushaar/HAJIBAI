# Staff invitations

An organization owner can invite staff to the dashboard. Before this, each organization had one login.

## What it does

- Settings, Team lists the people on the team and the open invitations. Every member sees the list
  of people. Only owners see invitations and the Invite, Resend, Revoke and Remove buttons.
- The owner types an email address. The server makes a random link token, and the database stores
  an invitation for that one organization with a hash of the token (never the token itself). It
  expires after 7 days and works once.
- The invitee gets an email through Supabase's own invitation email (the same mail path as sign-in
  links), sent with the server key from server code. If the email is not sent, the owner sees a
  link to copy and pass on by hand. That happens when `ALLOW_REAL_OUTBOUND` is off, when the server
  key is missing, when the person already has an account, or when sending fails.
- The invitee joins when signed in with the invited address: from the link (`/invite?token=...`),
  or from the setup page, which lists open invitations for their confirmed email. A person belongs
  to one organization, so someone already on a team cannot join another.
- Resend makes a new link and gives seven more days. The old link stops working. At most once a
  minute per invitation. A new invitation to the same address replaces the open one.
- Remove takes someone off the team right away. The last owner cannot be removed.
- A team holds at most 25 people, open invitations included.
- Every invite, resend, revoke, join and removal is written to the audit trail.

## Roles

| | Owner | Admin (older role) | Staff |
|---|---|---|---|
| See calls, messages, settings, billing state | yes | yes | yes |
| Mark messages handled | yes | yes | yes |
| Change settings, knowledge, hours, blocked numbers | yes | yes | no |
| Billing and buying a number | yes | yes | no |
| Delete anything | yes | yes | no |
| Invite, resend, revoke, remove people | yes | no | no |

Enforced in the database, not only by hiding buttons:

- Staff are not in `private.admin_org_ids()`, so every existing write and delete policy refuses
  them. Billing and numbers were already server-only writes, and the server actions check the role.
- Team changes go through `create_invitation`, `renew_invitation`, `revoke_invitation` and
  `remove_member`. Each checks that the signed-in user owns that organization.
- Browsers still cannot write `memberships`. Joining goes through `accept_invitation`, which only
  the server role may run. The server passes the user id and confirmed email from the auth
  service. The organization always comes from the invitation row, so an invitation cannot grant
  any other organization, and the email must match.
- Owners can read their own invitations but not the token hash column.

Migration: `supabase/migrations/0011_staff_invites.sql`. Tests: `test/invites.test.ts` (database)
and `test/invite-core.test.ts` (tokens, emails, redirect checks).

## How to turn it on

1. Apply migration `0011_staff_invites.sql` to the Supabase project.
2. `SUPABASE_SERVICE_ROLE_KEY` must be set (it already is needed for billing and /admin). Without
   it, member emails show as ids and invitees cannot join.
3. Supabase, Authentication, URL Configuration: the redirect list must allow
   `https://<site>/auth/callback?next=...` for every site address, for example `https://hajib.ai/**`.
4. Supabase, Authentication, Email Templates, Invite user: point the link at the site so it works
   on any device, for example
   `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite`. The callback already
   accepts this. With this template the invitee lands on the dashboard and finds the invitation
   on the setup page.
5. Set `ALLOW_REAL_OUTBOUND=true` in Vercel when invitation emails may go out. Until then owners
   copy the link by hand. Sign-in emails are not affected by this switch.

## Not verified

- Nothing here has run against the real Supabase project. The database rules are tested on an
  in-process Postgres with stand-ins for Supabase's auth functions.
- The Supabase invitation email has not been sent or opened. Whether the default invite template
  (a link through Supabase with the session in the address fragment) signs the person in on this
  site is not known; the template change in step 4 is the expected fix. If the link fails, the
  invitee can still sign in on the login page and join from the setup page.
- That `inviteUserByEmail` reports an existing account with the code `email_exists` is taken from
  the library's list of error codes, not seen live. Any other failure also shows the copyable link.
- The `next` value on sign-in links depends on Supabase keeping the query string of the redirect
  address. Not seen live.
- The Team page, invite page and setup page changes were type-checked, not opened in a browser.
- A removed person keeps their sign-in session. They lose access to the organization's data at
  once (row level security), and land on the setup page.
