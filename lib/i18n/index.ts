/**
 * lib/i18n/index.ts
 * Translations and language switching. Importing this file starts i18next
 * with the saved language, so import it once, first, in app/_layout.tsx.
 *
 * Which language is used, in order:
 *   1. the language the user picked in the app (kept on the device)
 *   2. the device language, when the app ships it
 *   3. English
 *
 * Text:   const { t } = useTranslation();  t("auth.title")
 *         i18n.t("errors.network")           outside components (stores, utils)
 * Switch: setLanguage("ar") | setLanguage("system")   or useLanguage()
 *
 * Languages are configured in languages.ts (see `npm run lang`). Keys are
 * typed from locales/en.json, and every other locale must contain the same
 * keys, so a missing translation is a compile error.
 *
 * Right-to-left: switching between a left-to-right and a right-to-left
 * language restarts the app on iOS and Android, because the layout direction
 * is fixed at startup. Switching between languages of the same direction is
 * instant.
 */
import { getLocales } from "expo-localization";
import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { applyDirection, restartApp } from "./direction";
import {
  FALLBACK_LANGUAGE,
  isLanguage,
  isRtlLanguage,
  LANGUAGES,
  type LanguageCode,
  type LanguagePreference,
} from "@/i18n/languages";
import { i18nStorage } from "./storage";

const i18n = createInstance();

const PREFERENCE_KEY = "language";
const RESTART_KEY = "direction-restart";

// Built from the language list: add a language in languages.ts, not here.
const resources = Object.fromEntries(
  LANGUAGES.map((language) => [
    language.code,
    { translation: language.resource },
  ]),
);

// ─── Choosing the language ────────────────────────────────────

function readPreference(): LanguagePreference {
  const saved = i18nStorage.get(PREFERENCE_KEY);
  return isLanguage(saved) ? saved : "system";
}

function deviceLanguage(): LanguageCode {
  try {
    for (const locale of getLocales()) {
      if (isLanguage(locale.languageCode)) return locale.languageCode;
    }
  } catch {
    // No locale information (for example during static rendering).
  }
  return FALLBACK_LANGUAGE;
}

export const resolveLanguage = (preference: LanguagePreference): LanguageCode =>
  preference === "system" ? deviceLanguage() : preference;

// ─── Layout direction ─────────────────────────────────────────

/**
 * Applies the language's direction. Returns true when the app is restarting
 * to apply it, in which case nothing else should change first.
 */
function syncDirection(language: LanguageCode): boolean {
  const rtl = isRtlLanguage(language);
  if (!applyDirection(rtl)) {
    i18nStorage.remove(RESTART_KEY);
    return false;
  }
  // One restart per direction change. If the direction still did not apply
  // after that restart, carry on instead of restarting forever.
  if (i18nStorage.get(RESTART_KEY) === String(rtl)) return false;
  i18nStorage.set(RESTART_KEY, String(rtl));
  // A refused restart is tried again on the next launch or language choice.
  restartApp(() => i18nStorage.remove(RESTART_KEY));
  return true;
}

// ─── Start ────────────────────────────────────────────────────

let preference = readPreference();
const listeners = new Set<() => void>();

void i18n.use(initReactI18next).init({
  resources,
  lng: resolveLanguage(preference),
  fallbackLng: FALLBACK_LANGUAGE,
  interpolation: { escapeValue: false },
  initAsync: false,
});

i18n.on("languageChanged", (language) => {
  if (typeof document !== "undefined") document.documentElement.lang = language;
});

/**
 * Applies the direction of the language the app started in. Call it once the
 * root layout has mounted: a restart needs a running activity.
 */
export function syncStartupDirection(): void {
  syncDirection(i18n.language as LanguageCode);
}

// ─── Changing the language ────────────────────────────────────

async function applyLanguage(language: LanguageCode) {
  if (syncDirection(language)) return;
  if (language !== i18n.language) await i18n.changeLanguage(language);
}

/**
 * Saves the choice and applies it. "system" follows the device language.
 * When the direction changes on iOS or Android the app restarts.
 */
export async function setLanguage(next: LanguagePreference): Promise<void> {
  if (next === "system") i18nStorage.remove(PREFERENCE_KEY);
  else i18nStorage.set(PREFERENCE_KEY, next);
  preference = next;
  // A choice made by the user always gets its restart.
  i18nStorage.remove(RESTART_KEY);
  listeners.forEach((listener) => listener());
  await applyLanguage(resolveLanguage(next));
}

/** Re-reads the device language. Does nothing unless "system" is chosen. */
export async function refreshSystemLanguage(): Promise<void> {
  if (preference === "system") await applyLanguage(deviceLanguage());
}

// ─── Reading the choice (used by useLanguage) ─────────────────

export const getLanguagePreference = () => preference;

export const subscribeLanguagePreference = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export default i18n;
