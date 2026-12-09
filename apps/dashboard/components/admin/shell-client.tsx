"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { AdminIcon, type AdminIconName } from "./icons";

export type AdminNavGroup = { label?: string; items: Array<{ href: string; label: string; icon: AdminIconName; exact?: boolean }> };

export function AdminNav({ groups, variant }: { groups: AdminNavGroup[]; variant: "side" | "top" }) {
  const path = usePathname() ?? "";
  const on = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(`${href}/`));
  if (variant === "top") {
    return (
      <ul className="flex w-max gap-1 text-[13px]">
        {groups.flatMap((g) => g.items).map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              aria-current={on(i.href, i.exact) ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${on(i.href, i.exact) ? "bg-carbon text-white" : "text-neutral-600 hover:bg-white hover:text-carbon"}`}
            >
              <AdminIcon name={i.icon} className="h-3.5 w-3.5" />
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <nav aria-label="Admin sections" className="space-y-6">
      {groups.map((g, gi) => (
        <div key={g.label ?? gi}>
          {g.label ? <div className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-500">{g.label}</div> : null}
          <ul className="space-y-0.5">
            {g.items.map((i) => {
              const active = on(i.href, i.exact);
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors ${active ? "bg-white/[0.09] text-white" : "text-neutral-400 hover:bg-white/[0.05] hover:text-neutral-100"}`}
                  >
                    {active ? <span aria-hidden className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-teal-400" /> : null}
                    <AdminIcon name={i.icon} className={`h-[17px] w-[17px] ${active ? "text-teal-300" : "text-neutral-500 group-hover:text-neutral-300"}`} />
                    {i.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// Finds an organization by name, slug, id or phone. Press / or Ctrl K (Cmd K) to jump here.
export function AdminSearch() {
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        ref.current?.focus();
        ref.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <form
      role="search"
      className="relative min-w-0 flex-1 sm:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        const q = ref.current?.value.trim() ?? "";
        router.push(q ? `/admin/orgs?q=${encodeURIComponent(q)}` : "/admin/orgs");
      }}
    >
      <AdminIcon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
      <input
        ref={ref}
        name="q"
        type="search"
        maxLength={100}
        aria-label="Search organizations"
        placeholder="Search organizations"
        className="h-9 w-full rounded-lg border border-neutral-200 bg-white ps-9 pe-14 text-[13px] text-carbon shadow-[0_1px_2px_rgba(11,16,21,0.04)] transition-colors placeholder:text-neutral-400 hover:border-neutral-300 focus:border-carbon focus:outline-2 focus:outline-offset-1 focus:outline-teal-600"
      />
      <kbd className="pointer-events-none absolute end-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 font-sans text-[11px] text-neutral-500 sm:block">Ctrl K</kbd>
    </form>
  );
}
