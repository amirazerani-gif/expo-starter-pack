/**
 * lib/i18n/storage.ts
 * Where the language choice is kept on iOS and Android: a SQLite key-value
 * store (expo-sqlite). It is read synchronously, so the saved language is
 * known before the first screen renders and the app never flashes the wrong
 * language.
 *
 * The web build uses storage.web.ts instead; Metro picks it by extension.
 */
import { SQLiteStorage } from "expo-sqlite/kv-store";

const store = new SQLiteStorage("i18n");

export const i18nStorage = {
  get: (key: string): string | null => store.getItemSync(key),
  set: (key: string, value: string): void => store.setItemSync(key, value),
  remove: (key: string): void => {
    store.removeItemSync(key);
  },
};
