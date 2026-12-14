/**
 * lib/i18n/storage.web.ts
 * Where the language choice is kept on the web: localStorage.
 *
 * `expo export` renders static pages in Node, where there is no `window`, so
 * reads return null and writes do nothing there.
 */
const local = () => (typeof window === "undefined" ? null : window.localStorage);

export const i18nStorage = {
  get: (key: string): string | null => {
    try {
      return local()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  set: (key: string, value: string): void => {
    try {
      local()?.setItem(key, value);
    } catch {}
  },
  remove: (key: string): void => {
    try {
      local()?.removeItem(key);
    } catch {}
  },
};
