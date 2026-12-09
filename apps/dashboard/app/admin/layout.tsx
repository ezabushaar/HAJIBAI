import { AdminShell } from "@/components/admin/shell";
import { roleLabel } from "@/lib/core/admin-tools";
import { requireAdmin, stripeMode } from "@/lib/server/admin";

// Platform admins only. Each page and action checks again: a layout alone is not a guard.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, role } = await requireAdmin();
  const notice =
    role === "readonly" || role === "support" ? (
      <p className="mb-6 flex items-center gap-2 rounded-xl border border-info/15 bg-info-subtle px-4 py-3 text-[13px] text-info-text">
        {role === "readonly"
          ? "You have read-only access. You can look at everything here, but forms will not save."
          : "You have support access: CRM, notes and sign-in help. Account, billing and platform changes need staff or an owner."}
      </p>
    ) : null;
  return (
    <AdminShell email={user.email ?? "Signed in"} roleName={roleLabel(role)} stripeMode={stripeMode()} notice={notice}>
      {children}
    </AdminShell>
  );
}
