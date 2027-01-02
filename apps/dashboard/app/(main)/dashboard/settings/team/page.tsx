import { changeRole, removeMember, revokeInvite } from "@/app/actions/team";
import { Notice } from "@/components/notice";
import { Section } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { InviteForm, ResendForm } from "@/components/team-forms";
import { btnSmall, input, mono, panel, pill } from "@/components/ui";
import { canManageTeam } from "@/lib/core/invites";
import { supportVisits } from "@/lib/server/support";
import { dateLocale, type Locale } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { loadInvites, loadMembers } from "@/lib/server/team";
import { requireOrg } from "@/lib/supabase/server";

export async function generateMetadata() {
  return { title: (await getT()).t("nav.team") };
}

// English texts. The page shows them through team.role.*, team.error.* and team.done.*.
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
  role: "Role changed. It applies the next time they open a page.",
};

const day = (iso: string, locale: Locale) => new Date(iso).toLocaleDateString(dateLocale(locale), { month: "short", day: "numeric", year: "numeric" });

// The people who can open this organization's dashboard, and the invitations still open.
export default async function Team({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, org } = await requireOrg();
  const { t, locale } = await getT();
  const errorText = (code: string) => t.maybe(`team.error.${code}`) ?? ERRORS[code] ?? t("team.error.failed");
  const isOwner = canManageTeam(org.role);
  const [members, invites] = await Promise.all([loadMembers(supabase, org.id), isOwner ? loadInvites(supabase, org.id) : Promise.resolve([])]);
  // HAJIB support visits on this business (migration 0066). Empty before it, or for staff.
  const visits = isOwner || org.role === "admin" ? await supportVisits(supabase).catch(() => []) : [];
  const owners = members.filter((m) => m.role === "owner").length;
  const now = Date.now();

  return (
    <div className="space-y-10">
      {sp.error || sp.done ? (
        <div className="space-y-2">
          {sp.error ? <Notice tone="bad">{errorText(sp.error)}</Notice> : null}
          {sp.done && DONE[sp.done] ? <Notice tone="ok">{t.maybe(`team.done.${sp.done}`) ?? DONE[sp.done]}</Notice> : null}
        </div>
      ) : null}

      <Section
        id="members"
        title={t("team.people")}
        intro={t("team.peopleIntro")}
      >
        <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
          {members.map((m) => {
            const lastOwner = m.role === "owner" && owners <= 1;
            return (
              <li key={m.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="font-medium" dir="ltr">{m.email ?? <span className={`${mono} text-xs`}>{m.userId}</span>}</span>
                  {m.userId === user.id ? <span className="text-neutral-600"> {t("team.you")}</span> : null}
                  <span className={`${pill.idle} ms-2`}>{t.maybe(`team.role.${m.role}`) ?? ROLES[m.role] ?? m.role}</span>
                </span>
                {isOwner && !lastOwner ? (
                  <form action={changeRole} className="flex items-center gap-2 text-sm">
                    <input type="hidden" name="user_id" value={m.userId} />
                    <label htmlFor={`role-${m.userId}`} className="sr-only">{t("team.roleLabel")}</label>
                    <select id={`role-${m.userId}`} name="role" defaultValue={m.role === "member" ? "staff" : m.role} className={`${input} !h-11 w-36 !py-0`}>
                      <option value="owner">{t("team.role.owner")}</option>
                      <option value="admin">{t("team.role.admin")}</option>
                      <option value="staff">{t("team.role.staff")}</option>
                    </select>
                    <SubmitButton className={btnSmall} pendingText={t("common.saving")}>{t("team.changeRole")}</SubmitButton>
                  </form>
                ) : null}
                {isOwner && !lastOwner ? (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-danger-text">{t("common.remove")}</summary>
                    <form action={removeMember} className="mt-2 flex items-center gap-2">
                      <input type="hidden" name="user_id" value={m.userId} />
                      <span className="text-neutral-600">{m.userId === user.id ? t("team.removeSelf") : t("team.loseAccess")}</span>
                      <SubmitButton className={btnSmall} pendingText={t("common.removing")}>{t("team.confirmRemove")}</SubmitButton>
                    </form>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Section>

      {isOwner || org.role === "admin" ? (
        <Section id="support" title={t("support.visitsTitle")}>
          <p className="mb-3 max-w-2xl text-sm text-neutral-600">{t("support.visitsIntro")}</p>
          {visits.length ? (
            <ul className="space-y-3">
              {visits.map((v) => (
                <li key={v.id} className={`${panel} space-y-1 p-4 text-sm`}>
                  <p className="font-medium" dir="auto">
                    {new Date(v.started_at).toLocaleString(locale === "ar" ? "ar" : "en-US", { dateStyle: "medium", timeStyle: "short" })}
                    {" "}
                    <span className="font-normal text-neutral-600" dir="ltr">{v.staff_email}</span>
                  </p>
                  <p dir="auto">{t("support.reason", { reason: v.reason })}</p>
                  <p className="text-neutral-600">
                    {v.pages.length ? t("support.pages", { pages: v.pages.map((p) => p.replace("/dashboard", "") || "/").join(", ") }) : t("support.noPages")}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-neutral-600">{t("support.none")}</p>
          )}
        </Section>
      ) : null}

      <Section id="roles" title={t("team.rolesTitle")}>
        <ul className="grid gap-3 sm:grid-cols-3">
          {(["owner", "admin", "staff"] as const).map((r) => (
            <li key={r} className={`${panel} p-4`}>
              <div className="font-semibold">{t(`team.role.${r}`)}</div>
              <p className="mt-1 text-sm text-neutral-600">{t(`team.can.${r}`)}</p>
            </li>
          ))}
        </ul>
      </Section>

      {isOwner ? (
        <>
          <Section
            id="invite"
            title={t("team.invite")}
            intro={t("team.inviteIntro")}
          >
            <div className={`${panel} max-w-2xl p-4 sm:p-5`}>
              <InviteForm locale={locale} />
            </div>
          </Section>

          <Section id="invites" title={t("team.open")}>
            {invites.length ? (
              <ul className={`${panel} divide-y divide-neutral-200 text-sm`}>
                {invites.map((i) => {
                  const expired = new Date(i.expiresAt).getTime() <= now;
                  return (
                    <li key={i.id} className="space-y-2 px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span>
                          <span className="font-medium" dir="ltr">{i.email}</span>{" "}
                          {expired ? (
                            <span className={pill.warning}>{t("team.expired")}</span>
                          ) : (
                            <span className="text-neutral-600">{t("team.worksUntil", { date: day(i.expiresAt, locale) })}</span>
                          )}
                        </span>
                        <form action={revokeInvite}>
                          <input type="hidden" name="id" value={i.id} />
                          <SubmitButton className={btnSmall} pendingText={t("team.revoking")}>{t("team.revoke")}</SubmitButton>
                        </form>
                      </div>
                      <ResendForm id={i.id} locale={locale} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-neutral-600">{t("team.noOpen")}</p>
            )}
          </Section>
        </>
      ) : (
        <Notice>{t("team.onlyOwner")}</Notice>
      )}
    </div>
  );
}
