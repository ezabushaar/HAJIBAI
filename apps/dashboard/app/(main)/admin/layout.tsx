import { config } from "@/lib/server/env";
import Link from "next/link";
import { Doorway } from "@/components/doorway";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireAdmin } from "@/lib/server/admin";

const NAV: Array<[string, string]> = [
  ["/admin", "Overview"],
  ["/admin/orgs", "Organizations"],
  ["/admin/crm", "CRM"],
  ["/admin/health", "Health"],
  ["/admin/users", "Users"],
  ["/admin/activity", "Activity"],
  ["/admin/ports", "Number transfers"],
  ["/admin/texting", "Texting registrations"],
  ["/admin/settings", "Settings"],
  ["/admin/status", "Platform status"],
];

// Platform admins only. Each page and action checks again: a layout alone is not a guard.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireAdmin();
  return (
    <div className="hj-canvas min-h-screen lg:p-6">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-[1500px] flex-col overflow-hidden bg-white lg:flex-row lg:rounded-3xl lg:border lg:border-line">
        <aside className="flex flex-col gap-5 bg-ink px-4 py-5 text-white lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)] lg:w-[16rem] lg:shrink-0 lg:px-5 lg:py-7">
          <Link href="/admin" aria-label="Platform admin" className="flex items-center gap-3 px-1">
            <span className="flex h-[40px] w-[34px] items-end justify-center">
              <Doorway size={28} bar="#0A1A1F" />
            </span>
            <span className="text-[22px] font-semibold leading-none tracking-[-0.03em]" dir="ltr">HAJIB.AI</span>
          </Link>
          <AdminNav nav={config().textingFeature ? NAV : NAV.filter(([href]) => href !== "/admin/texting")} />
          <div className="mt-auto hidden space-y-3 lg:block">
            <div className="rounded-2xl bg-white/10 p-4">
              <span className="inline-flex rounded-full bg-teal-500 px-2.5 py-0.5 text-xs font-semibold text-[#04201B]">{role === "owner" ? "Super admin" : "Staff"}</span>
              <p className="mt-2 break-all text-[13px] leading-snug text-white/70">{user.email}</p>
            </div>
            <Link href="/dashboard" className="flex h-11 items-center justify-center rounded-xl bg-white text-sm font-semibold text-ink hover:bg-neutral-100">Back to my dashboard</Link>
          </div>
          <Link href="/dashboard" className="inline-flex min-h-11 items-center text-sm text-white/80 underline underline-offset-2 lg:hidden">Back to my dashboard</Link>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
