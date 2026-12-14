/**
 * lib/i18n/languages.ts
 * The one place that describes the app's languages. Everything else (the
 * translations, the switcher, the layout direction) is built from this list.
 *
 * Manage it with the command, which also updates app.json:
 *   npm run lang                 list the languages and check they agree
 *   npm run lang -- add fr       add French (a copy of en.json to translate)
 *   npm run lang -- remove fr    remove it
 *
 * Each entry:
 *   code      the language code, 2 or 3 letters (a regional variant such as
 *             pt-BR uses the plain code, pt)
 *   name      the language written in itself, shown in the switcher
 *   rtl       true for right-to-left scripts (Arabic, Hebrew, Persian, Urdu)
 *   resource  its locale file, which must contain every key of en.json: a
 *             missing key is a compile error
 *
 * English is the source language: its keys type t(), and it is the fallback.
 * It cannot be removed. `npm run check` fails if this list, the locale files
 * and `supportedLocales` of the expo-localization plugin in app.json disagree.
 */
import arLocale from "./locales/ar.json";
import enLocale from "./locales/en.json";

type LanguageEntry = {
  code: string;
  name: string;
  rtl: boolean;
  resource: typeof enLocale;
};

export const LANGUAGES = [
  {
    code: "en",
    name: "English",
    rtl: false,
    resource: enLocale,
  },
  {
    code: "ar",
    name: "العربية",
    rtl: true,
    resource: arLocale,
  },
] as const satisfies readonly LanguageEntry[];

export type LanguageCode = (typeof LANGUAGES)[number]["code"];

/** A shipped language, or "system" to follow the device language. */
export type LanguagePreference = LanguageCode | "system";

/** Used when the device language is not shipped. */
export const FALLBACK_LANGUAGE: LanguageCode = "en";

export const isLanguage = (value: unknown): value is LanguageCode =>
  LANGUAGES.some((language) => language.code === value);

export const isRtlLanguage = (code: LanguageCode) =>
  LANGUAGES.some((language) => language.code === code && language.rtl);
