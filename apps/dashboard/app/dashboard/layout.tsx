import { signOut } from "@/app/actions/auth";
import { AppNav, type NavItem } from "@/components/app-nav";
import { TrialCard } from "@/components/trial-card";
import { isPlatformAdmin } from "@/lib/server/env";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { org, user, supabase } = await requireOrg();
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
    { href: "/dashboard/contacts", label: "Contacts", icon: "people" },
    { href: "/dashboard/settings", label: "Receptionist", icon: "voice" },
    { href: "/dashboard/knowledge", label: "Knowledge", icon: "book" },
    { href: "/dashboard/number", label: "Phone number", icon: "hash" },
    { href: "/dashboard/billing", label: "Billing", icon: "card" },
  ];
  const trialEnded = setup.trial.onTrial && !setup.trial.active;
  return (
    <div className="min-h-screen bg-white">
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-carbon px-3 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
      >
        Skip to content
      </a>
      <AppNav
        orgName={org.name}
        items={items}
        admin={platformAdmin}
        trial={<TrialCard trial={setup.trial} compact />}
        account={
          <form action={signOut} className="flex items-center justify-between gap-2 px-1 text-xs">
            <span className="min-w-0 truncate text-slate">{user.email}</span>
            <button className="shrink-0 rounded px-1 py-0.5 text-neutral-700 underline-offset-2 hover:text-carbon hover:underline focus-visible:outline-2 focus-visible:outline-teal-600">
              Sign out
            </button>
          </form>
        }
      />
      <main id="main" className="min-w-0 lg:ps-64">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
          {trialEnded ? <TrialCard trial={setup.trial} /> : null}
          {children}
        </div>
      </main>
    </div>
  );
}
