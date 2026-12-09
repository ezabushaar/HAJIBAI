import { signOut } from "@/app/actions/auth";
import { AppNav, type LineStatus, type NavGroup } from "@/components/app-nav";
import { Avatar } from "@/components/avatar";
import { TrialCard } from "@/components/trial-card";
import { Notice } from "@/components/notice";
import { platformAdminRole } from "@/lib/server/admin";
import { integrationStatus } from "@/lib/server/env";
import { publicSettings } from "@/lib/server/platform";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { org, user, supabase } = await requireOrg();
  const [setup, unread, settings, adminRole] = await Promise.all([
    loadSetup(supabase),
    supabase.from("messages").select("id", { count: "exact", head: true }).eq("status", "new"),
    publicSettings(),
    platformAdminRole(user.email),
  ]);
  // The platform owner gets a way into the platform page. Nobody else sees that it exists.
  const platformAdmin = !!adminRole;
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const status: LineStatus = !setup.config?.published ? "draft" : integrationStatus().voiceServiceLive ? "live" : "pending";
  const groups: NavGroup[] = [
    { items: [{ href: "/dashboard", label: "Home", icon: "home" }] },
    {
      label: "Inbox",
      items: [
        { href: "/dashboard/calls", label: "Calls", icon: "phone" },
        { href: "/dashboard/messages", label: "Messages", icon: "inbox", badge: unread.count ?? 0 },
        { href: "/dashboard/contacts", label: "Contacts", icon: "people" },
        { href: "/dashboard/search", label: "Search", icon: "search" },
      ],
    },
    {
      label: "Receptionist",
      items: [
        { href: "/dashboard/settings", label: "Greeting and voice", icon: "voice" },
        { href: "/dashboard/knowledge", label: "Knowledge", icon: "book" },
        { href: "/dashboard/settings/hours", label: "Hours", icon: "clock" },
        { href: "/dashboard/settings/calls", label: "Call handling", icon: "route" },
        { href: "/dashboard/settings/menu", label: "Services and prices", icon: "tag" },
        { href: "/dashboard/settings/staff", label: "Staff", icon: "team" },
      ],
    },
    {
      label: "Account",
      items: [
        { href: "/dashboard/number", label: "Phone number", icon: "hash" },
        { href: "/dashboard/billing", label: "Plan and billing", icon: "card" },
        { href: "/dashboard/account/notifications", label: "Notifications", icon: "bell" },
        { href: "/dashboard/account/data", label: "Your data", icon: "shield", also: ["/dashboard/account/activity"] },
      ],
    },
  ];
  const trialEnded = setup.trial.onTrial && !setup.trial.active;
  const email = user.email ?? "";
  return (
    <div className="min-h-screen bg-neutral-50">
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-carbon px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
      >
        Skip to content
      </a>
      <AppNav
        orgName={org.name}
        groups={groups}
        status={status}
        admin={platformAdmin}
        trial={<TrialCard trial={setup.trial} compact />}
        account={
          <form action={signOut} className="flex items-center gap-2.5 rounded-lg px-1 py-1">
            <Avatar name={email.split("@")[0]?.replace(/[._-]+/g, " ")} seed={email} size="sm" />
            <span className="min-w-0 flex-1 truncate text-[13px] text-neutral-700">{email}</span>
            <button className="shrink-0 rounded-md px-2 py-1 text-[13px] text-neutral-600 hover:bg-neutral-100 hover:text-carbon focus-visible:outline-2 focus-visible:outline-teal-600">
              Sign out
            </button>
          </form>
        }
      />
      <main id="main" className="min-w-0 pb-24 lg:ps-[17rem] lg:pb-0 print:ps-0 print:pb-0">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {settings.announcement ? (
            <div className="mb-6"><Notice tone={settings.tone === "warning" ? "warn" : "info"}>{settings.announcement}</Notice></div>
          ) : null}
          {trialEnded ? <TrialCard trial={setup.trial} /> : null}
          {children}
        </div>
      </main>
    </div>
  );
}
