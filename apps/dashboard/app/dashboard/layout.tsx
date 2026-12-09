import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { requireOrg } from "@/lib/supabase/server";

const NAV: Array<[string, string]> = [
  ["/dashboard", "Overview"],
  ["/dashboard/messages", "Messages"],
  ["/dashboard/calls", "Calls"],
  ["/dashboard/settings", "Receptionist"],
  ["/dashboard/number", "Phone number"],
  ["/dashboard/billing", "Billing"],
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { org } = await requireOrg();
  return (
    <div className="mx-auto max-w-5xl px-5 py-6">
      <header className="mb-8 border-b border-rule pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-lg font-semibold tracking-tight">{org.name}</div>
            <div className="text-sm text-ink-soft">Hajib receptionist</div>
          </div>
          <form action={signOut}>
            <button className="text-sm text-ink-soft underline-offset-2 hover:text-ink hover:underline">Sign out</button>
          </form>
        </div>
        <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {NAV.map(([href, name]) => (
            <Link key={href} href={href} className="hover:text-pen">{name}</Link>
          ))}
        </nav>
      </header>
      {children}
    </div>
  );
}
