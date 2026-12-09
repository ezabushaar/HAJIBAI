import "server-only";
import { cookies } from "next/headers";
import { dirOf, isLocale, LOCALE_COOKIE, translator, type Locale } from "@/lib/i18n/messages";

// The dashboard language comes from a cookie set by the switch in the side menu. With no cookie
// the dashboard is in English, as before.
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : "en";
}

// Everything a server page needs to speak the chosen language.
export async function getT() {
  const locale = await getLocale();
  return { locale, dir: dirOf(locale), t: translator(locale) };
}
