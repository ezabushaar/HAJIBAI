"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Tabs that are links: each tab is its own page, so the back button and shared links work.
// On wide screens the sidebar already lists these pages, so callers can hide them there.
export function TabNav({ label, tabs, className = "" }: { label: string; tabs: Array<{ href: string; label: string }>; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className={`-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] ${className}`}>
      <ul className="flex w-max gap-1 rounded-lg bg-neutral-100 p-1 text-sm">
        {tabs.map((tab) => {
          const on = pathname === tab.href;
          return (
            <li key={tab.href} className="shrink-0">
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={`block rounded-md px-3 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  on ? "bg-white font-medium text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.08)]" : "text-neutral-600 hover:text-carbon"
                }`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
