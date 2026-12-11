"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Tabs that are links: each tab is its own page, so the back button and shared links work.
// On wide screens the sidebar already lists these pages, so callers can hide them there.
export function TabNav({ label, tabs, className = "" }: { label: string; tabs: Array<{ href: string; label: string }>; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className={`-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] ${className}`}>
      <ul className="flex w-max gap-2 text-sm">
        {tabs.map((tab) => {
          const on = pathname === tab.href;
          return (
            <li key={tab.href} className="shrink-0">
              <Link
                href={tab.href}
                aria-current={on ? "page" : undefined}
                className={`block rounded-full px-4 py-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
                  on ? "bg-carbon text-white" : "bg-[#eef2f2] text-carbon hover:bg-[#e3e9e9]"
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
