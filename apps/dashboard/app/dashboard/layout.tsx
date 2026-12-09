import Link from "next/link";
import { CompactMark } from "@/components/brand-mark";
import { signOut } from "@/app/actions/auth";
import { isPlatformAdmin } from "@/lib/server/env";
import { TrialCard } from "@/components/trial-card";
import { loadSetup } from "@/lib/setup";
import { requireOrg } from "@/lib/supabase/server";

const NAV: Array<[string, string]> = [
  ["/dashboard", "Overview"],
  ["/dashboard/messages", "Messages"],
  ["/dashboard/calls", "Calls"],
  ["/dashboard/settings", "Receptionist"],
  ["/dashboard/knowledge", "Knowledge"],
  ["/dashboard/number", "Phone number"],
  ["/dashboard/billing", "Billing"],
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { org, user, supabase } = await requireOrg();
  const setup = await loadSetup(supabase);
  // The platform owner gets a way into the platform page. Nobody else sees that it exists.
  const platformAdmin = isPlatformAdmin(user.email);
  return (
    <div className="mx-auto max-w-5xl px-6 py-6">
      <header className="mb-8 border-b border-neutral-200 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" aria-label="HAJIB.AI" className="p-1">
              <CompactMark className="h-5 w-auto text-carbon" />
            </Link>
            <div className="border-s border-neutral-200 ps-4">
              <div className="font-semibold tracking-[-0.01em]">{org.name}</div>
              <div className="text-xs text-slate">Voice receptionist</div>
            </div>
          </div>
          <form action={signOut}>
            <button className="text-sm text-neutral-600 underline-offset-2 hover:text-carbon hover:underline">Sign out</button>
          </form>
        </div>
        <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {NAV.map(([href, name]) => (
            <Link key={href} href={href} className="text-neutral-700 hover:text-carbon">{name}</Link>
          ))}
          {platformAdmin ? <Link href="/admin" className="font-medium text-carbon hover:underline">Platform admin</Link> : null}
        </nav>
      </header>
      <TrialCard trial={setup.trial} />
      {children}
    </div>
  );
}
