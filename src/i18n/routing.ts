import { defineRouting } from "next-intl/routing";

export const locales = ["az", "ru", "en"] as const;
export type Locale = (typeof locales)[number];
/** each language in its own words, for the switcher */
export const LOCALE_NAMES: Record<Locale, string> = { az: "Azərbaycanca", ru: "Русский", en: "English" };
/** used when the visitor's device asks for a language the site does not have */
export const defaultLocale: Locale = "az";

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "always",
  localeCookie: { name: "SATIS_LOCALE", maxAge: 60 * 60 * 24 * 365 },
});
