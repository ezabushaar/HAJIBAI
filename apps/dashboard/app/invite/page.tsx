import type { Metadata } from "next";
import Link from "next/link";
import { sendLink, signOut } from "@/app/actions/auth";
import { acceptInvite } from "@/app/actions/team";
import { Wordmark } from "@/components/brand-mark";
import { SubmitButton } from "@/components/submit-button";
import { btn, btnQuiet, input, label, link, panel } from "@/components/ui";
import { hashInviteToken, invitePath } from "@/lib/core/invites";
import { confirmedEmail, inviteByTokenHash } from "@/lib/server/team";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Join your team" };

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
  const error = sp.error ? <p role="alert" className="mt-3 text-sm text-danger-text">{ERRORS[sp.error] ?? ERRORS.failed}</p> : null;

  if (!hash) {
    return (
      <Card title="This link is not valid">
        <p className="mt-2 text-sm text-neutral-600">Check that the whole link was copied, or ask the owner for a new invitation.</p>
      </Card>
    );
  }

  const supabase = await supabaseServer();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    return (
      <Card title="Join your team">
        <p className="mt-2 text-sm text-neutral-600">
          Sign in with the email address this invitation was sent to. We email you a link that brings you back here.
        </p>
        {sp.sent === "1" ? (
          <p role="status" className="mt-5 rounded-md border border-success/30 bg-success-subtle p-3 text-sm text-success-text">
            Check your email for the sign-in link. Open it on this device.
          </p>
        ) : (
          <form action={sendLink} className="mt-5 space-y-3">
            <input type="hidden" name="next" value={invitePath(token)} />
            <div>
              <label htmlFor="email" className={label}>Email</label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={`${input} mt-1`} />
            </div>
            <SubmitButton className={`${btn} w-full`} pendingText="Sending...">Email me a sign-in link</SubmitButton>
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
      <Card title="This invitation cannot be used">
        <p className="mt-2 text-sm text-neutral-600">{ERRORS.invalid}</p>
        <Link href="/dashboard" className={`${btnQuiet} mt-5`}>Go to the dashboard</Link>
      </Card>
    );
  }
  if (!invite.forThisUser) {
    return (
      <Card title="Wrong email address">
        <p className="mt-2 text-sm text-neutral-600">
          You are signed in as {data.user.email}. {ERRORS.other_email}
        </p>
        <form action={signOut} className="mt-5">
          <SubmitButton className={btnQuiet} pendingText="Signing out...">Sign out</SubmitButton>
        </form>
      </Card>
    );
  }
  if (member.data) {
    return (
      <Card title="Already on a team">
        <p className="mt-2 text-sm text-neutral-600">{ERRORS.has_org}</p>
        <Link href="/dashboard" className={`${btnQuiet} mt-5`}>Go to the dashboard</Link>
      </Card>
    );
  }
  return (
    <Card title={`Join ${invite.orgName}`}>
      <p className="mt-2 text-sm text-neutral-600">
        You were invited as staff. You will see calls, messages and settings, and can mark messages handled.
      </p>
      <form action={acceptInvite} className="mt-5">
        <input type="hidden" name="token" value={token} />
        <SubmitButton className={btn} pendingText="Joining...">Join the team</SubmitButton>
      </form>
      {error}
    </Card>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <Link href="/" className="mx-auto block w-fit p-1" aria-label="HAJIB.AI">
        <Wordmark className="h-5 w-auto text-carbon" />
      </Link>
      <div className={`${panel} mt-8 p-6`}>
        <h1 className="text-2xl font-semibold tracking-[-0.02em]" dir="auto">{title}</h1>
        {children}
      </div>
      <p className="mt-4 text-sm text-neutral-600">
        Not expecting this? <Link href="/" className={link}>Go to the home page</Link>
      </p>
    </main>
  );
}
