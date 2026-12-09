import Link from "next/link";
import { CompactMark } from "@/components/brand-mark";
import { AdminIcon } from "./icons";
import { AdminNav, AdminSearch, type AdminNavGroup } from "./shell-client";

export const ADMIN_NAV: AdminNavGroup[] = [
  { items: [{ href: "/admin", label: "Overview", icon: "overview", exact: true }] },
  {
    label: "Customers",
    items: [
      { href: "/admin/orgs", label: "Organizations", icon: "orgs" },
      { href: "/admin/health", label: "Needs attention", icon: "health" },
      { href: "/admin/crm", label: "CRM", icon: "crm" },
      { href: "/admin/users", label: "Users", icon: "users" },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/admin/costs", label: "Costs and margin", icon: "money" },
      { href: "/admin/activity", label: "Activity", icon: "activity" },
      { href: "/admin/status", label: "Status", icon: "status" },
      { href: "/admin/settings", label: "Settings", icon: "settings" },
    ],
  },
];

// The frame around every admin page: a dark sidebar with the sections, a top bar with search,
// and a soft grey canvas. On small screens the sections become a scrolling row under the top bar.
export function AdminShell({
  email,
  roleName,
  stripeMode,
  notice,
  children,
}: {
  email: string;
  roleName: string;
  stripeMode: string | null;
  notice?: React.ReactNode;
  children: React.ReactNode;
}) {
  const initial = (email[0] ?? "?").toUpperCase();
  return (
    <div className="min-h-screen bg-[#f6f7f9] lg:grid lg:grid-cols-[248px_1fr]">
      <div className="hidden bg-carbon lg:block">
      <aside className="sticky top-0 flex h-screen flex-col text-neutral-300">
        <div className="flex h-16 items-center gap-3 px-5">
          <Link href="/admin" aria-label="Platform admin" className="flex items-center gap-2.5">
            <CompactMark className="h-[18px] w-auto text-white" />
            <span className="text-[14px] font-semibold tracking-[-0.01em] text-white">Hajib</span>
          </Link>
          <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-300 ring-1 ring-inset ring-white/10">Admin</span>
        </div>
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-2">
          <AdminNav groups={ADMIN_NAV} variant="side" />
        </div>
        <div className="border-t border-white/[0.07] p-3">
          {stripeMode ? (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-[12px]">
              <span className="text-neutral-400">Stripe</span>
              <span className={`inline-flex items-center gap-1.5 font-medium ${stripeMode === "live" ? "text-teal-300" : "text-warning"}`}>
                <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${stripeMode === "live" ? "bg-teal-400" : "bg-warning"}`} />
                {stripeMode === "live" ? "Live mode" : "Test mode"}
              </span>
            </div>
          ) : null}
          <div className="flex items-center gap-3 rounded-lg px-2 py-2">
            <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-500 text-[13px] font-semibold text-carbon">{initial}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-white">{email}</div>
              <div className="text-[11px] text-neutral-400">{roleName}</div>
            </div>
            <Link href="/dashboard" title="Back to my dashboard" aria-label="Back to my dashboard" className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-white">
              <AdminIcon name="exit" />
            </Link>
          </div>
        </div>
      </aside>
      </div>

      <div className="min-w-0">
        <div className="sticky top-0 z-20 border-b border-neutral-200/70 bg-[#f6f7f9]/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-3 px-5 lg:px-8">
            <Link href="/admin" aria-label="Platform admin" className="flex items-center gap-2 lg:hidden">
              <CompactMark className="h-4 w-auto text-carbon" />
              <span className="rounded bg-carbon px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white">Admin</span>
            </Link>
            <AdminSearch />
            <div className="ms-auto flex shrink-0 items-center gap-2">
              {stripeMode && stripeMode !== "live" ? (
                <span className="hidden items-center gap-1.5 rounded-md bg-warning-subtle px-2 py-1 text-[12px] font-medium text-warning-text ring-1 ring-inset ring-warning/20 sm:inline-flex lg:hidden">
                  Stripe test mode
                </span>
              ) : null}
              <Link href="/dashboard" aria-label="My dashboard" className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] font-medium text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] transition-colors hover:bg-neutral-50 sm:px-3">
                <span className="hidden sm:inline">My dashboard</span>
                <AdminIcon name="arrow" className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <div className="overflow-x-auto px-3 pb-2 lg:hidden">
            <AdminNav groups={ADMIN_NAV} variant="top" />
          </div>
        </div>
        <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-8 lg:px-8">
          {notice}
          {children}
        </div>
      </div>
    </div>
  );
}
