import { getT } from "@/lib/i18n/server";

// Permission denied (design v6): says who can do this and what to do, without a dead end.
export async function NoAccess({ who = "owner" }: { who?: "owner" | "admin" }) {
  const { t } = await getT();
  return (
    <div role="note" className="flex items-start gap-4 rounded-2xl bg-sand p-5">
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-sand-ink">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d="M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4" /></svg>
      </span>
      <span>
        <span className="block font-semibold text-ink">{t(who === "owner" ? "noAccess.ownerTitle" : "noAccess.adminTitle")}</span>
        <span className="mt-1 block text-[15px] text-sand-ink">{t("noAccess.body")}</span>
      </span>
    </div>
  );
}
