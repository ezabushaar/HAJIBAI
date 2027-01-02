import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { setLanguage } from "@/app/actions/language";
import { loadReceptionistStatus } from "@/lib/server/receptionist-status";
import { AppNav, type LineStatus, type NavGroup } from "@/components/app-nav";
import { Avatar } from "@/components/avatar";
import { HtmlLang } from "@/components/html-lang";
import { TrialCard } from "@/components/trial-card";
import { UsageMini } from "@/components/usage";
import { loadUsage } from "@/lib/usage";
import { Notice } from "@/components/notice";
import { groupLabel, navLabel } from "@/lib/i18n/nav";
import { getT } from "@/lib/i18n/server";
import { closeSupportSession } from "@/app/actions/support";
import { SubmitButton } from "@/components/submit-button";
import { btnSmall } from "@/components/ui";
import { logSupportView } from "@/lib/server/support";
import { platformAdminRole } from "@/lib/server/admin";
import { publicSettings } from "@/lib/server/platform";
import { loadSetup } from "@/lib/setup";
import { loadBrand } from "@/lib/server/brand";
import { requireOrg } from "@/lib/supabase/server";
import { PhoneBar } from "@/components/phone-bar";
import { SettingsTabs } from "@/components/settings-tabs";
import { SETTINGS_TABS } from "@/lib/settings-tabs";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { org, user, supabase, support } = await requireOrg();
  // HAJIB support session: every page opened is written down for the owner.
  if (support) await logSupportView(support.id).catch(() => undefined);
  // White label: the brand set on this location's group (its first location), if any.
  const brand = await loadBrand(org.id);
  const { t, locale, dir } = await getT();
  const [setup, unread, settings, adminRole, toCheck, usage] = await Promise.all([
    loadSetup(supabase),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("status", "new"),
    publicSettings(supabase),
    platformAdminRole(user.email),
    // Calls the receptionist asked the owner to check. An error (no column yet) just means no badge.
    supabase.from("calls").select("id", { count: "exact", head: true }).not("review_reason", "is", null).is("reviewed_at", null),
    loadUsage(supabase, org.id).catch(() => null),
  ]);
  const rs = await loadReceptionistStatus(supabase, setup);
  // The platform owner gets a way into the platform page. Nobody else sees that it exists.
  const platformAdmin = !!adminRole;
  // "Live" only from the voice agent's own check-ins and a real routed call (lib/core/status.ts).
  const status: LineStatus = rs.state;
  const english: NavGroup[] = [
    {
      items: [
        { href: "/dashboard", label: "Home", icon: "home" },
        { href: "/dashboard/results", label: "AI results", icon: "chart" },
      ],
    },
    {
      label: "Inbox",
      items: [
        { href: "/dashboard/calls", label: "Calls", icon: "phone", badge: toCheck.error ? 0 : (toCheck.count ?? 0), badgeLabel: t("review.toCheck"), badgeTone: "warning" },
        { href: "/dashboard/messages", label: "Messages", icon: "inbox", badge: unread.count ?? 0 },
        { href: "/dashboard/contacts", label: "Contacts", icon: "people" },
        ...(org.role === "owner" ? [{ href: "/dashboard/dialer", label: "Phone", icon: "dialpad" as const }] : []),
      ],
    },
    {
      label: "Setup",
      items: [
        {
          href: "/dashboard/settings",
          label: "Receptionist",
          icon: "voice",
          also: ["/dashboard/knowledge"],
          exclude: ["/dashboard/settings/team", "/dashboard/settings/phone", "/dashboard/settings/notifications"],
        },
        {
          href: "/dashboard/org",
          label: "Settings",
          icon: "gear",
          also: ["/dashboard/number", "/dashboard/billing", "/dashboard/settings/team", "/dashboard/settings/phone", "/dashboard/settings/notifications", "/dashboard/integrations", "/dashboard/account"],
        },
      ],
    },
  ];
  const groups: NavGroup[] = english.map((group) => ({
    label: group.label ? groupLabel(t, group.label) : undefined,
    items: group.items.map((item) => ({
      ...item,
      label:
        item.label === "Receptionist"
          ? t("nav.receptionist")
          : item.label === "Settings"
            ? t("nav.settings")
            : item.label === "AI results"
              ? t("nav.results")
              : navLabel(t, item.href, item.label),
    })),
  }));
  const trialEnded = setup.trial.onTrial && !setup.trial.active;
  const email = user.email ?? "";
  return (
    <div className="hj-canvas min-h-screen" lang={locale} dir={dir}>
      <HtmlLang lang={locale} dir={dir} />
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-carbon px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
      >
        {t("nav.skip")}
      </a>
      <AppNav
        orgName={org.name}
        brandName={brand?.brand_name ?? null}
        brandColor={brand?.brand_color ?? null}
        groups={groups}
        status={status}
        admin={platformAdmin}
        labels={{
          status: { live: t("nav.status.live"), draft: t("nav.status.draft"), setup: t("nav.status.setup"), activating: t("nav.status.activating"), unknown: t("nav.status.unknown") },
          home: t("nav.home"),
          menu: t("nav.menu"),
          main: t("nav.main"),
          quick: t("nav.quick"),
          closeMenu: t("nav.closeMenu"),
          new: t("nav.new"),
          admin: t("nav.admin"),
          more: t("nav.more"),
          tabs: {
            "/dashboard": t("nav.homePage"),
            "/dashboard/calls": t("nav.calls"),
            "/dashboard/messages": t("nav.messages"),
            "/dashboard/settings": t("nav.receptionist"),
          },
        }}
        trial={<TrialCard trial={setup.trial} compact locale={locale} />}
        plan={<UsageMini usage={usage} locale={locale} />}
        account={
          <div className="space-y-2">
            <form action={setLanguage} className="px-1">
              <input type="hidden" name="lang" value={locale === "ar" ? "en" : "ar"} />
              <button
                lang={locale === "ar" ? "en" : "ar"}
                title={t("nav.switchLanguage")}
                className="flex h-8 w-full items-center justify-center rounded-full bg-white text-[13px] font-medium text-carbon hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
              >
                {t("nav.otherLanguage")}
              </button>
            </form>
            <form action={signOut} className="flex items-center gap-2.5 rounded-lg px-1 py-1">
              <Avatar name={email.split("@")[0]?.replace(/[._-]+/g, " ")} seed={email} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[13px] text-neutral-700" dir="ltr">{email}</span>
              <button className="shrink-0 rounded-md px-2 py-1 text-[13px] text-neutral-600 hover:bg-neutral-100 hover:text-carbon focus-visible:outline-2 focus-visible:outline-teal-600">
                {t("nav.signOut")}
              </button>
            </form>
          </div>
        }
      />
      {/* Direction F: on wide screens the app sits in one white rounded frame on the mint canvas,
          the sidebar inside it. Phones keep the full-width layout with the tab bar. */}
      <main id="main" className="min-w-0 pb-24 lg:ps-[calc(17rem+1.5rem)] lg:pe-6 lg:pb-6 lg:pt-6">
        <div className="lg:min-h-[calc(100vh-3rem)] lg:rounded-3xl lg:border lg:border-line lg:bg-white">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          <div className="mb-6 hidden items-center justify-end gap-3 lg:flex">
            <Link href="/dashboard#test-call" className="me-auto inline-flex h-11 items-center gap-2.5 rounded-full bg-[#e3f1ee] ps-1.5 pe-5 text-[15px] font-medium hover:bg-[#d8ece7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
              <span aria-hidden className="hj-orb h-8 w-8 rounded-full" />
              {t("shell.talk")}
            </Link>
            <span className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#f1f4f5] px-4 text-[15px]" dir="auto">
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M5 9v6M9.5 5v14M14.5 8v8M19 10.5v3" /></svg>
              {new Date().toLocaleDateString(locale === "ar" ? "ar" : "en-US", { month: "short", day: "numeric", year: "numeric" })}
            </span>
            <span className="inline-flex items-center gap-2 text-sm text-neutral-700">
              <span aria-hidden className={`h-2.5 w-2.5 rounded-full ring-4 ${status === "live" ? "bg-teal-500 ring-teal-100" : status === "activating" ? "bg-[#1D5FA0] ring-[#E8F1FB]" : status === "unknown" ? "border border-dashed border-neutral-500 bg-white ring-transparent" : "bg-neutral-400 ring-neutral-100"}`} />
              {t(`nav.status.${status}`)}
            </span>
            <Link href="/dashboard/account" aria-label={t("nav.account")} className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600">
              <Avatar name={email.split("@")[0]?.replace(/[._-]+/g, " ")} seed={email} />
            </Link>
          </div>
          {support ? (
            <div role="status" className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[#f7dc9c] bg-[#fff8e6] px-4 py-3 text-sm text-ink" dir="auto">
              <span className="font-semibold">{t("support.banner", { org: org.name })}</span>
              <span className="text-neutral-700">{t("support.reason", { reason: support.reason })}</span>
              <span className="text-neutral-700">{t("support.until", { time: new Date(support.expires_at).toLocaleTimeString(locale === "ar" ? "ar" : "en-US", { hour: "numeric", minute: "2-digit" }) })}</span>
              <form action={closeSupportSession} className="ms-auto">
                <SubmitButton className={btnSmall} pendingText={t("support.ending")}>{t("support.end")}</SubmitButton>
              </form>
            </div>
          ) : null}
          {settings.announcement ? (
            <div className="mb-6" dir="auto"><Notice tone={settings.tone === "warning" ? "warn" : "info"}>{settings.announcement}</Notice></div>
          ) : null}
          {trialEnded ? <TrialCard trial={setup.trial} locale={locale} /> : null}
          <SettingsTabs
            label={t("nav.settingsPages")}
            tabs={SETTINGS_TABS.map((tab) => ({ ...tab, label: navLabel(t, tab.href, tab.label) }))}
          />
          {children}
        </div>
        </div>
      </main>
      {support ? null : <PhoneBar locale={locale} orgId={org.id} userId={user.id} />}
    </div>
  );
}
