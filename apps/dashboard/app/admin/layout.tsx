import Link from "next/link";
import { roleLabel } from "@/lib/core/admin-tools";
import { CompactMark } from "@/components/brand-mark";
import { requireAdmin } from "@/lib/server/admin";

const NAV: Array<[string, string]> = [
  ["/admin", "Overview"],
  ["/admin/orgs", "Organizations"],
  ["/admin/crm", "CRM"],
  ["/admin/health", "Health"],
  ["/admin/users", "Users"],
  ["/admin/activity", "Activity"],
  ["/admin/settings", "Settings"],
  ["/admin/status", "Platform status"],
];

// Platform admins only. Each page and action checks again: a layout alone is not a guard.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireAdmin();
  return (
    <div className="mx-auto max-w-6xl px-5 py-6">
      <header className="mb-8 border-b border-neutral-200 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/admin" aria-label="Platform admin" className="p-1">
              <CompactMark className="h-5 w-auto text-carbon" />
            </Link>
            <div className="border-s border-neutral-200 ps-4">
              <div className="font-semibold tracking-[-0.01em]">Platform admin</div>
              <div className="text-xs text-slate">Signed in as {user.email} ({roleLabel(role).toLowerCase()})</div>
            </div>
          </div>
          <Link href="/dashboard" className="text-sm text-neutral-600 underline-offset-2 hover:text-carbon hover:underline">Back to my dashboard</Link>
        </div>
        <nav className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {NAV.map(([href, name]) => (
            <Link key={href} href={href} className="text-neutral-700 hover:text-carbon">{name}</Link>
          ))}
        </nav>
      </header>
      {role === "readonly" || role === "support" ? (
        <p className="mb-6 rounded-lg bg-neutral-100 px-4 py-3 text-sm text-neutral-700">
          {role === "readonly"
            ? "You have read-only access. You can look at everything here, but forms will not save."
            : "You have support access: CRM, notes and sign-in help. Account, billing and platform changes need staff or an owner."}
        </p>
      ) : null}
      {children}
    </div>
  );
}
