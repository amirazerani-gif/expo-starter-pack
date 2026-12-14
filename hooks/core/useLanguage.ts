/**
 * hooks/core/useLanguage.ts
 * The current language and how to change it.
 *
 *   const { language, preference, languages, setLanguage } = useLanguage();
 *   setLanguage("ar");        // a shipped language
 *   setLanguage("system");    // follow the device language
 *
 * `language` is what is displayed now; `preference` is what the user chose
 * ("system" until they pick one). useSystemLanguageSync() keeps a "system"
 * choice in step with the device when the app returns to the foreground.
 */
import {
  getLanguagePreference,
  refreshSystemLanguage,
  setLanguage,
  subscribeLanguagePreference,
} from "@/lib/i18n";
import {
  isRtlLanguage,
  LANGUAGES,
  type LanguageCode,
} from "@/lib/i18n/languages";
import { useEffect, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";

export function useLanguage() {
  // Subscribing through useTranslation re-renders on a language change.
  const { i18n } = useTranslation();
  const preference = useSyncExternalStore(
    subscribeLanguagePreference,
    getLanguagePreference,
    getLanguagePreference,
  );
  const language = i18n.language as LanguageCode;

  return {
    language,
    preference,
    isRtl: isRtlLanguage(language),
    languages: LANGUAGES,
    setLanguage,
  };
}

/** Mount once in the root layout. */
export function useSystemLanguageSync() {
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active") void refreshSystemLanguage();
    });
    return () => sub.remove();
  }, []);
}
