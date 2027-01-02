import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site/footer";
import { SiteHeader } from "@/components/site/header";
import type { Locale } from "@/lib/site/nav";

// Every public page: shared header, main landmark, shared footer. lang and dir come from the
// root layout (English or Arabic), so screen readers get the right language from the server.
export function SiteShell({ locale, path, dark = false, children }: { locale: Locale; path: string; dark?: boolean; children: ReactNode }) {
  return (
    <div className={locale === "ar" ? "font-sans" : "font-sans"}>
      <SiteHeader locale={locale} path={path} dark={dark} />
      <main id="main" className={dark ? "-mt-16 lg:-mt-[72px]" : ""}>{children}</main>
      <SiteFooter locale={locale} path={path} />
    </div>
  );
}
