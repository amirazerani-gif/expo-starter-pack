/**
 * lib/cache/persist.ts
 * Keeps the TanStack Query cache on disk, so data is still there after the
 * app is closed and opened again.
 *
 * How it fits together:
 *  - the QueryClient holds the cache in memory
 *  - `persister` saves a snapshot of it to `cacheStorage` (see storage.ts)
 *    after every change, and loads it back when the app starts
 *  - <PersistQueryClientProvider> in the root layout runs both, using
 *    `persistOptions`
 * Invalidating, refetching or removing a query changes the cache, so the next
 * snapshot replaces the stored one. There is nothing to sync by hand.
 *
 * Tuning (all in this file):
 *  - CACHE_MAX_AGE   how long saved data is kept (default 7 days)
 *  - CACHE_VERSION   bump it when a response shape changes: older saved
 *                    caches are then discarded instead of restored
 *  - what is saved   every successful query except those with
 *                    `meta: { persist: false }`. Mutations are never saved.
 *
 * The data is stored unencrypted, unlike the token in SecureStore. Mark
 * queries that return sensitive data with `meta: { persist: false }`.
 */
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  defaultShouldDehydrateQuery,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  PersistedClient,
  PersistQueryClientOptions,
} from "@tanstack/react-query-persist-client";
import { cacheStorage } from "./storage";

/** How long saved data is kept, in milliseconds. */
export const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/** Bump when a response shape changes so old saved caches are discarded. */
export const CACHE_VERSION = "1";

/** The key the saved cache is stored under. */
const CACHE_KEY = "query-cache";

export const persister = createAsyncStoragePersister({
  storage: cacheStorage,
  key: CACHE_KEY,
  // The cache is saved at most once per interval, with the latest snapshot.
  throttleTime: 1000,
});

export const persistOptions: Omit<PersistQueryClientOptions, "queryClient"> = {
  persister,
  maxAge: CACHE_MAX_AGE,
  buster: CACHE_VERSION,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      defaultShouldDehydrateQuery(query) && query.meta?.persist !== false,
    shouldDehydrateMutation: () => false,
  },
};

/**
 * Empties the cache in memory and deletes the saved copy.
 *
 * The saved copy is deleted right away: waiting for the next snapshot would
 * leave the old data on disk if the app is closed in the meantime.
 */
export async function wipeCache(client: QueryClient) {
  void client.cancelQueries();
  client.clear();
  await persister.removeClient();
}

/** What the cache holds right now, in memory and on disk. */
export type CacheInfo = {
  /** Queries held in memory. */
  inMemory: number;
  /** Whether a saved copy exists on disk. */
  saved: boolean;
  /** Queries in the saved copy. */
  savedQueries: number;
  /** The query hashes in the saved copy (`query.queryHash`). */
  savedHashes: string[];
  /** Size of the saved copy, in characters. */
  savedSize: number;
  /** When the saved copy was written, in milliseconds since the epoch. */
  savedAt: number | null;
};

/**
 * Reads the state of the cache for display (the Cache panel on the demo
 * dashboard uses it). It reads the saved copy as stored, so it shows what
 * the next launch would restore.
 */
export async function getCacheInfo(client: QueryClient): Promise<CacheInfo> {
  const info: CacheInfo = {
    inMemory: client.getQueryCache().getAll().length,
    saved: false,
    savedQueries: 0,
    savedHashes: [],
    savedSize: 0,
    savedAt: null,
  };
  try {
    const raw = await cacheStorage?.getItem(CACHE_KEY);
    if (!raw) return info;
    const saved = JSON.parse(raw) as PersistedClient;
    return {
      ...info,
      saved: true,
      savedQueries: saved.clientState.queries.length,
      savedHashes: saved.clientState.queries.map((query) => query.queryHash),
      savedSize: raw.length,
      savedAt: saved.timestamp,
    };
  } catch {
    return info;
  }
}
