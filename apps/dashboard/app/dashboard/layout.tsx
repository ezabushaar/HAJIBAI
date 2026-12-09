import { signOut } from "@/app/actions/auth";
import { setLanguage } from "@/app/actions/language";
import { AppNav, type NavItem } from "@/components/app-nav";
import { HtmlLang } from "@/components/html-lang";
import { TrialCard } from "@/components/trial-card";
import { getT } from "@/lib/i18n/server";
import { isPlatformAdmin } from "@/lib/server/env";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { org, user, supabase } = await requireOrg();
  const { t, locale, dir } = await getT();
  const [setup, unread] = await Promise.all([
    loadSetup(supabase),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  // The platform owner gets a way into the platform page. Nobody else sees that it exists.
  const platformAdmin = isPlatformAdmin(user.email);
  const items: NavItem[] = [
    { href: "/dashboard", label: "Overview", icon: "home" },
    { href: "/dashboard/messages", label: "Messages", icon: "inbox", badge: unread.count ?? 0 },
    { href: "/dashboard/calls", label: "Calls", icon: "phone" },
    { href: "/dashboard/settings", label: "Receptionist", icon: "voice" },
    { href: "/dashboard/knowledge", label: "Knowledge", icon: "book" },
    { href: "/dashboard/number", label: "Phone number", icon: "hash" },
    { href: "/dashboard/billing", label: "Billing", icon: "card" },
  ];
  // Labels are looked up by link, so an item added above without a dictionary entry still shows,
  // in English.
  const NAV_KEYS: Record<string, string> = {
    "/dashboard": "nav.overview",
    "/dashboard/messages": "nav.messages",
    "/dashboard/calls": "nav.calls",
    "/dashboard/settings": "nav.receptionist",
    "/dashboard/knowledge": "nav.knowledge",
    "/dashboard/number": "nav.number",
    "/dashboard/billing": "nav.billing",
  };
  const navItems = items.map((item) => ({ ...item, label: t.maybe(NAV_KEYS[item.href] ?? "") ?? item.label }));
  const trialEnded = setup.trial.onTrial && !setup.trial.active;
  return (
    <div className="min-h-screen bg-white" lang={locale} dir={dir}>
      <HtmlLang lang={locale} dir={dir} />
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-carbon px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
      >
        {t("nav.skip")}
      </a>
      <AppNav
        orgName={org.name}
        items={navItems}
        admin={platformAdmin}
        labels={{
          openMenu: t("nav.openMenu"),
          closeMenu: t("nav.closeMenu"),
          home: t("nav.home"),
          tagline: t("nav.tagline"),
          main: t("nav.main"),
          new: t("nav.new"),
          admin: t("nav.admin"),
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
            <form action={signOut} className="flex items-center justify-between gap-2 px-1 text-xs">
              <span className="min-w-0 truncate text-slate" dir="ltr">{user.email}</span>
              <button className="shrink-0 rounded px-1 py-0.5 text-neutral-700 underline-offset-2 hover:text-carbon hover:underline focus-visible:outline-2 focus-visible:outline-teal-600">
                {t("nav.signOut")}
              </button>
            </form>
          </div>
        }
      />
      <main id="main" className="min-w-0 lg:ps-64">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {trialEnded ? <TrialCard trial={setup.trial} locale={locale} /> : null}
          {children}
        </div>
      </main>
    </div>
  );
}
