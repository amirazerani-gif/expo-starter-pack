/**
 * lib/i18n/i18next.d.ts
 * Types every translation key from locales/en.json, so t("auth.titel") is a
 * compile error and keys autocomplete.
 */
import "i18next";
import type en from "@/i18n/locales/en.json";

declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "translation";
    resources: { translation: typeof en };
  }
}
