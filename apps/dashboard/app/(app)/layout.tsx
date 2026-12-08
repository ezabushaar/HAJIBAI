import Link from "next/link";
import { redirect } from "next/navigation";
import { currentOrg } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await currentOrg();
  if (!ctx) redirect("/login");
  if (!ctx.org) {
    return (
      <main className="mx-auto mt-24 max-w-md p-6">
        <h1 className="text-xl font-semibold">No organization yet</h1>
        <p className="mt-2 text-stone-600">Your account is not linked to an organization. Ask HAJIB staff to add you.</p>
      </main>
    );
  }
  return (
    <div className="mx-auto max-w-4xl p-6">
      <header className="mb-6 flex items-center justify-between border-b border-stone-200 pb-3">
        <div>
          <div className="text-lg font-semibold">{ctx.org.name}</div>
          <div className="text-xs text-stone-500">HAJIB AI receptionist</div>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link href="/">Overview</Link>
          <Link href="/messages">Messages</Link>
          <Link href="/calls">Calls</Link>
          <Link href="/settings">Settings</Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
