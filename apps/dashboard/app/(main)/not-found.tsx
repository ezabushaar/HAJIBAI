import Link from "next/link";
import { Doorway } from "@/components/doorway";
import { getT } from "@/lib/i18n/server";

// Not found (design v6): a closed door, one way back.
export default async function NotFound() {
  const { t, dir, locale } = await getT();
  return (
    <main dir={dir} lang={locale} className="flex min-h-[70vh] items-center justify-center bg-canvas px-4">
      <div className="max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <span className="mx-auto flex h-16 w-16 items-end justify-center rounded-2xl bg-canvas pb-2">
          <Doorway size={32} fill="#7D8F8C" bar="#F5F6F2" />
        </span>
        <h1 className="mt-5 text-xl font-semibold tracking-[-0.02em]">{t("notFound.title")}</h1>
        <p className="mt-2 text-[15px] text-neutral-600">{t("notFound.body")}</p>
        <Link href="/dashboard" className="mt-6 inline-flex h-11 items-center rounded-xl bg-teal-500 px-5 text-[15px] font-semibold text-[#04201B] hover:bg-teal-400">{t("notFound.home")}</Link>
      </div>
    </main>
  );
}
