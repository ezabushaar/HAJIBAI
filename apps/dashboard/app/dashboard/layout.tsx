import { signOut } from "@/app/actions/auth";
import { setLanguage } from "@/app/actions/language";
import { AppNav, type LineStatus, type NavGroup } from "@/components/app-nav";
import { Avatar } from "@/components/avatar";
import { HtmlLang } from "@/components/html-lang";
import { TrialCard } from "@/components/trial-card";
import { Notice } from "@/components/notice";
import { groupLabel, navLabel } from "@/lib/i18n/nav";
import { getT } from "@/lib/i18n/server";
import { platformAdminRole } from "@/lib/server/admin";
import { integrationStatus } from "@/lib/server/env";
import { publicSettings } from "@/lib/server/platform";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";
import { PhoneBar } from "@/components/phone-bar";
import { SettingsTabs } from "@/components/settings-tabs";
import { SETTINGS_TABS } from "@/lib/settings-tabs";
import { SectionFrame } from "@/components/section-panel";
import { RECEPTIONIST_TABS } from "@/components/receptionist-tabs";

const RECEPTIONIST_ICONS = ["voice", "book", "clock", "route", "team", "spark", "bell"] as const;
const SETTINGS_ICONS = ["hash", "card", "people", "dialpad", "plug", "key"] as const;

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { org, user, supabase } = await requireOrg();
  const { t, locale, dir } = await getT();
  const [setup, unread, settings, adminRole, toCheck] = await Promise.all([
    loadSetup(supabase),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("status", "new"),
    publicSettings(supabase),
    platformAdminRole(user.email),
    // Calls the receptionist asked the owner to check. An error (no column yet) just means no badge.
    supabase.from("calls").select("id", { count: "exact", head: true }).not("review_reason", "is", null).is("reviewed_at", null),
  ]);
  // The platform owner gets a way into the platform page. Nobody else sees that it exists.
  const platformAdmin = !!adminRole;
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const status: LineStatus = !setup.config?.published ? "draft" : integrationStatus().voiceServiceLive ? "live" : "pending";
  const english: NavGroup[] = [
    { items: [{ href: "/dashboard", label: "Home", icon: "home" }] },
    {
      label: "Inbox",
      items: [
        { href: "/dashboard/calls", label: "Calls", icon: "phone", badge: toCheck.error ? 0 : (toCheck.count ?? 0), badgeLabel: t("review.toCheck"), badgeTone: "warning" },
        { href: "/dashboard/messages", label: "Messages", icon: "inbox", badge: unread.count ?? 0 },
        { href: "/dashboard/contacts", label: "Contacts", icon: "people" },
        { href: "/dashboard/dialer", label: "Team phone", icon: "dialpad" },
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
          exclude: ["/dashboard/settings/team", "/dashboard/settings/phone"],
        },
        {
          href: "/dashboard/number",
          label: "Settings",
          icon: "gear",
          also: ["/dashboard/billing", "/dashboard/settings/team", "/dashboard/settings/phone", "/dashboard/integrations", "/dashboard/account"],
        },
      ],
    },
  ];
  const groups: NavGroup[] = english.map((group) => ({
    label: group.label ? groupLabel(t, group.label) : undefined,
    items: group.items.map((item) => ({
      ...item,
      label: item.label === "Receptionist" ? t("nav.receptionist") : item.label === "Settings" ? t("nav.settings") : navLabel(t, item.href, item.label),
    })),
  }));
  const trialEnded = setup.trial.onTrial && !setup.trial.active;
  const email = user.email ?? "";
  return (
    <div className="min-h-screen bg-neutral-50" lang={locale} dir={dir}>
      <HtmlLang lang={locale} dir={dir} />
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-carbon px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
      >
        {t("nav.skip")}
      </a>
      <AppNav
        orgName={org.name}
        groups={groups}
        status={status}
        admin={platformAdmin}
        labels={{
          status: { live: t("nav.status.live"), draft: t("nav.status.draft"), pending: t("common.approvedNotAnswering") },
          home: t("nav.home"),
          menu: t("nav.menu"),
          main: t("nav.main"),
          quick: t("nav.quick"),
          closeMenu: t("nav.closeMenu"),
          new: t("nav.new"),
          admin: t("nav.admin"),
          more: t("nav.more"),
          search: t("nav.search"),
          keypad: t("nav.keypad"),
          account: t("nav.account"),
          tabs: {
            "/dashboard": t("nav.homePage"),
            "/dashboard/calls": t("nav.calls"),
            "/dashboard/messages": t("nav.messages"),
            "/dashboard/settings": t("nav.receptionist"),
          },
        }}
        trial={<TrialCard trial={setup.trial} compact locale={locale} />}
        account={
          <div className="space-y-2">
            <form action={setLanguage} className="px-1">
              <input type="hidden" name="lang" value={locale === "ar" ? "en" : "ar"} />
              <button
                lang={locale === "ar" ? "en" : "ar"}
                title={t("nav.switchLanguage")}
                className="flex h-8 w-full items-center justify-center rounded-md border border-neutral-300 bg-white text-[13px] font-medium text-carbon hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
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
      <main id="main" className="min-w-0 pb-24 lg:ps-[84px] lg:pt-14 lg:pb-0">
        <SectionFrame
          sections={[
            {
              title: t("nav.receptionist"),
              label: t("nav.receptionistPages"),
              items: RECEPTIONIST_TABS.map((tab, i) => ({ ...tab, label: navLabel(t, tab.href, tab.label), icon: RECEPTIONIST_ICONS[i] })),
            },
            {
              title: t("nav.settings"),
              label: t("nav.settingsPages"),
              items: SETTINGS_TABS.map((tab, i) => ({ ...tab, label: navLabel(t, tab.href, tab.label), icon: SETTINGS_ICONS[i] })),
            },
          ]}
        >
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-8">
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
        </SectionFrame>
      </main>
      <PhoneBar locale={locale} orgId={org.id} userId={user.id} />
    </div>
  );
}
