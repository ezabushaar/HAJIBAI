"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600";

const ICONS: Record<string, string> = {
  "/admin": "M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  "/admin/orgs": "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  "/admin/crm": "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h10",
  "/admin/health": "M5 9v6M9.5 5v14M14.5 8v8M19 10.5v3",
  "/admin/users": "M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z",
  "/admin/activity": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  "/admin/settings": "M9 4 7 20M17 4l-2 16M4 9h16M3 15h16",
  "/admin/status": "M3 13h5l1.5 3h5L16 13h5M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z",
};

// The platform admin menu, in the same look as the customer dashboard: the open page is a Carbon pill.
export function AdminNav({ nav }: { nav: Array<[string, string]> }) {
  const pathname = usePathname();
  const on = (href: string) => (href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Platform admin" className="flex gap-1 overflow-x-auto lg:flex-col [scrollbar-width:none]">
      {nav.map(([href, name]) => {
        const active = on(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex h-11 shrink-0 items-center gap-3.5 rounded-xl px-4 text-[15px] font-medium transition-colors ${focus} ${
              active ? "bg-teal-500 text-[#04201B]" : "text-white/75 hover:bg-white/10 hover:text-white"
            }`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              <path d={ICONS[href] ?? ICONS["/admin"]} />
            </svg>
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
