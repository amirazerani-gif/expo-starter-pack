/**
 * lib/queryClient.ts
 * The single QueryClient, plus everything that connects TanStack Query to
 * the app: connectivity, app focus, global error routing and sign-out cleanup.
 *
 * Wiring: pass `queryClient` to <PersistQueryClientProvider> (with
 * `persistOptions` from lib/cache/persist.ts) and call useAppFocus() once,
 * both in the root layout.
 *
 * Persistence: the cache is saved to disk and restored at launch (see
 * lib/cache/persist.ts). `clearCache()` empties it, in memory and on disk.
 * A query that returns sensitive data opts out with `meta: { persist: false }`.
 *
 * Error routing:
 *  - Mutations: failures toast by default. A mutation that feeds a form with
 *    inline errors opts out with `meta: { skipGlobalError: true }`. That only
 *    covers 4xx: 5xx and network failures always toast, since nothing inline
 *    can meaningfully handle them.
 *  - Queries: silent by default, so a background refetch never interrupts
 *    the user. Opt in per query with `meta: { reportErrors: true }`.
 */
import { isApiError } from "@/api/errors";
import { CACHE_MAX_AGE, wipeCache } from "@/lib/cache/persist";
import i18n from "@/lib/i18n";
import { useErrorStore } from "@/stores/core/error.store";
import { useAuthStore } from "@/stores/dev/auth.store";
import NetInfo from "@react-native-community/netinfo";
import {
  focusManager,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";

// ─── Typed meta ───────────────────────────────────────────────
// Makes `meta` flags autocomplete and turns typos into compile errors.
declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: {
      /** Toast when this query fails. Default: silent. */
      reportErrors?: boolean;
      /** Set to false to keep this query's data out of the saved cache. */
      persist?: boolean;
    };
    mutationMeta: {
      /** Skip the global toast for 4xx; the call site shows the error inline. */
      skipGlobalError?: boolean;
    };
  }
}

// ─── Connectivity ─────────────────────────────────────────────
// Pauses requests while offline and resumes them when the network returns.
// Connectivity is verified against a real endpoint, not just the radio state.
// configure() must run BEFORE the listener below: it discards every listener
// registered earlier, which would silently disable offline detection.
NetInfo.configure({
  reachabilityUrl: "https://clients3.google.com/generate_204",
  reachabilityTest: async (r) => r.status === 204,
  reachabilityRequestTimeout: 15_000,
  reachabilityShortTimeout: 5_000,
  reachabilityLongTimeout: 60_000,
});

onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) =>
    setOnline(!!state.isConnected && state.isInternetReachable !== false),
  ),
);

// ─── App focus ────────────────────────────────────────────────
/** Refetches stale queries when the app returns to the foreground. */
export function useAppFocus() {
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) =>
      focusManager.setFocused(status === "active"),
    );
    return () => sub.remove();
  }, []);
}

// ─── Client ───────────────────────────────────────────────────
/** A 4xx the call site can handle inline. Everything else is global. */
const isInlineHandleable = (error: unknown) =>
  isApiError(error) && error.status < 500;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Must be at least the persisted maxAge, or unused queries are garbage
      // collected (and dropped from the saved cache) after 5 minutes.
      gcTime: CACHE_MAX_AGE,
      // A 4xx fails the same way every time, so only 5xx and network
      // failures are retried (twice).
      retry: (count, error) => !isInlineHandleable(error) && count < 2,
    },
    // Never retry mutations: a silent retry could submit a form twice.
    mutations: { retry: false },
  },

  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      if (mutation.meta?.skipGlobalError && isInlineHandleable(error)) return;
      useErrorStore.getState().reportError(error);
    },
  }),

  queryCache: new QueryCache({
    onError: (error, query) => {
      if (!query.meta?.reportErrors) return;
      useErrorStore.getState().reportError(error);
    },
  }),
});

// ─── Clearing the cache ───────────────────────────────────────
/**
 * Cancels in-flight queries and empties the cache, in memory and on disk.
 * Call it from anywhere, for example behind a "Clear cache" button.
 */
export const clearCache = () => wipeCache(queryClient);

// ─── Language change ──────────────────────────────────────────
// The API answers in the language sent in Accept-Language, so data fetched in
// the old language (messages, translated labels) is refetched in the new one.
i18n.on("languageChanged", () => {
  void queryClient.invalidateQueries();
});

// ─── Sign-out cleanup ─────────────────────────────────────────
// Whatever ends the session (logout, 401, account deletion), in-flight
// requests are cancelled and no cached data survives to the next user, in
// memory or on disk.
useAuthStore.subscribe((state, prev) => {
  if (state.status === "guest" && prev.status !== "guest") {
    clearCache().catch((error) =>
      console.error("[cache] could not delete the saved cache", error),
    );
  }
});
