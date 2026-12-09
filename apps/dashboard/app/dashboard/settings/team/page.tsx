import type { Metadata } from "next";
import { removeMember, revokeInvite } from "@/app/actions/team";
import { Notice } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { InviteForm, ResendForm } from "@/components/team-forms";
import { btnSmall, mono, panel, pill } from "@/components/ui";
import { canManageTeam } from "@/lib/core/invites";
import { loadInvites, loadMembers } from "@/lib/server/team";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Team" };

const ROLES: Record<string, string> = { owner: "Owner", admin: "Admin", staff: "Staff", member: "Staff" };

const ERRORS: Record<string, string> = {
  owner: "Only an owner of the organization can do that.",
  last_owner: "The last owner cannot be removed. Every organization keeps at least one owner.",
  closed: "That invitation is no longer open.",
  failed: "That did not work. Try again.",
};
const DONE: Record<string, string> = {
  revoked: "Invitation revoked. Its link no longer works.",
  removed: "Removed from the team. They can no longer open this dashboard.",
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

// The people who can open this organization's dashboard, and the invitations still open.
export default async function Team({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, org } = await requireOrg();
  const isOwner = canManageTeam(org.role);
  const [members, invites] = await Promise.all([loadMembers(supabase, org.id), isOwner ? loadInvites(supabase, org.id) : Promise.resolve([])]);
  const owners = members.filter((m) => m.role === "owner").length;
  const now = Date.now();

  return (
    <div className="space-y-10">
      {sp.error || sp.done ? (
        <div className="space-y-2">
          {sp.error ? <Notice tone="bad">{ERRORS[sp.error] ?? ERRORS.failed}</Notice> : null}
          {sp.done && DONE[sp.done] ? <Notice tone="ok">{DONE[sp.done]}</Notice> : null}
        </div>
      ) : null}

      <Section
        id="members"
        title="People"
        intro="Staff see calls, messages and settings, and can mark messages handled. They cannot change settings, billing or the phone number, delete anything, or invite others."
      >
        <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
          {members.map((m) => {
            const lastOwner = m.role === "owner" && owners <= 1;
            return (
              <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-medium">{m.email ?? <span className={`${mono} text-xs`}>{m.userId}</span>}</span>
                  {m.userId === user.id ? <span className="text-neutral-600"> (you)</span> : null}
                  <span className={`${pill.idle} ml-2`}>{ROLES[m.role] ?? m.role}</span>
                </span>
                {isOwner && !lastOwner ? (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-danger-text">Remove</summary>
                    <form action={removeMember} className="mt-2 flex items-center gap-2">
                      <input type="hidden" name="user_id" value={m.userId} />
                      <span className="text-neutral-600">{m.userId === user.id ? "Remove yourself?" : "They lose access right away."}</span>
                      <SubmitButton className={btnSmall} pendingText="Removing...">Confirm remove</SubmitButton>
                    </form>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Section>

      {isOwner ? (
        <>
          <Section
            id="invite"
            title="Invite staff"
            intro="They get a sign-in link by email and join this organization the first time they sign in with that address. A person can belong to one organization."
          >
            <div className={`${panel} max-w-2xl p-4 sm:p-5`}>
              <InviteForm />
            </div>
          </Section>

          <Section id="invites" title="Open invitations">
            {invites.length ? (
              <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
                {invites.map((i) => {
                  const expired = new Date(i.expiresAt).getTime() <= now;
                  return (
                    <li key={i.id} className="space-y-2 px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span>
                          <span className="font-medium">{i.email}</span>{" "}
                          {expired ? (
                            <span className={pill.warning}>Expired</span>
                          ) : (
                            <span className="text-neutral-600">works until {day(i.expiresAt)}</span>
                          )}
                        </span>
                        <form action={revokeInvite}>
                          <input type="hidden" name="id" value={i.id} />
                          <SubmitButton className={btnSmall} pendingText="Revoking...">Revoke</SubmitButton>
                        </form>
                      </div>
                      <ResendForm id={i.id} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-neutral-600">No open invitations.</p>
            )}
          </Section>
        </>
      ) : (
        <Notice>Only an owner can invite or remove people.</Notice>
      )}
    </div>
  );
}
