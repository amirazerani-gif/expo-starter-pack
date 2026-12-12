/**
 * lib/cache/storage.web.ts
 * Where the persisted query cache is kept on the web: localStorage.
 *
 * `expo export` renders static pages in Node, where there is no `window`, so
 * the storage is `undefined` there and the persister does nothing.
 */
export const cacheStorage =
  typeof window === "undefined" ? undefined : window.localStorage;
