/**
 * components/dev/cachePanel.tsx
 * A live view of the query cache, to see and test persistence. The dark
 * window lists every query held in memory (it scrolls) and updates as queries
 * load, refetch or are removed; below it are the totals for the saved copy on
 * disk and two controls. Example-only: safe to delete with the rest of
 * components/dev.
 *
 * Try it:
 *  - open Items: its row appears, and t("dev.cache.onDisk") follows about a second later
 *  - tap Reload app: the rows are back at once, before any screen asks for
 *    data. That is the restore from disk.
 *  - tap Clear cache: the rows and the saved copy are gone.
 * A screen that is already showing data keeps it after Clear cache, until you
 * leave it. Built on getCacheInfo() and the clearCache() function.
 */
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { toast } from "@/components/ui/toast";
import { getCacheInfo, type CacheInfo } from "@/lib/cache/persist";
import { clearCache, queryClient } from "@/lib/queryClient";
import { darkTheme, useTheme } from "@/theme";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { DevSettings, Platform, ScrollView, View } from "react-native";
import type { TFunction } from "i18next";
import { verticalScale } from "react-native-size-matters";

/** How often the ages and the saved copy are re-read, in milliseconds. */
const REFRESH_MS = 1000;
/** Height of the dark window; the list scrolls inside it. */
const WINDOW_HEIGHT = verticalScale(210);

const MONO = Platform.select({ ios: "Menlo", default: "monospace" });

/** Reloading is a development tool on native; the web can always reload. */
const CAN_RELOAD = Platform.OS === "web" || __DEV__;

function reloadApp() {
  if (Platform.OS === "web") window.location.reload();
  else DevSettings.reload();
}

// ─── Reading the cache ────────────────────────────────────────

type QueryState =
  "fetching" | "paused" | "error" | "loading" | "stale" | "fresh";

type Entry = {
  hash: string;
  label: string;
  state: QueryState;
  updatedAt: number;
  /** False when the query sets `meta: { persist: false }`. */
  persists: boolean;
};

const STATE_TONE: Record<QueryState, BadgeTone> = {
  fetching: "info",
  paused: "neutral",
  error: "error",
  loading: "neutral",
  stale: "warning",
  fresh: "success",
};

/** "GET /v1/items/{item}" plus the params, shortened. */
function labelOf(key: readonly unknown[]) {
  const [method, path, init] = key;
  if (typeof method !== "string" || typeof path !== "string") {
    return JSON.stringify(key);
  }
  const params = (init as { params?: unknown } | undefined)?.params;
  const text = params ? JSON.stringify(params) : "";
  const short = text.length > 36 ? `${text.slice(0, 35)}…` : text;
  return `${method.toUpperCase()} ${path}${short && short !== "{}" ? ` ${short}` : ""}`;
}

function readEntries(): Entry[] {
  const staleTime = queryClient.getDefaultOptions().queries?.staleTime;
  return queryClient
    .getQueryCache()
    .getAll()
    .map((query) => {
      const { status, fetchStatus } = query.state;
      // Nothing observes a restored query, and then isStale() only knows
      // about invalidation, so the default staleTime decides.
      const stale =
        query.getObserversCount() > 0
          ? query.isStale()
          : query.isStaleByTime(typeof staleTime === "number" ? staleTime : 0);
      const state: QueryState =
        fetchStatus === "fetching"
          ? "fetching"
          : fetchStatus === "paused"
            ? "paused"
            : status === "error"
              ? "error"
              : status === "pending"
                ? "loading"
                : stale
                  ? "stale"
                  : "fresh";
      return {
        hash: query.queryHash,
        label: labelOf(query.queryKey),
        state,
        updatedAt: query.state.dataUpdatedAt,
        persists: query.meta?.persist !== false,
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

// ─── Formatting ───────────────────────────────────────────────

function formatSize(characters: number) {
  return characters < 1024
    ? `${characters} B`
    : `${(characters / 1024).toFixed(1)} KB`;
}

function formatAge(t: TFunction, timestamp: number) {
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
  if (seconds < 60) return t("dev.cache.seconds", { n: seconds });
  if (seconds < 3600)
    return t("dev.cache.minutes", { n: Math.floor(seconds / 60) });
  return t("dev.cache.hours", { n: Math.floor(seconds / 3600) });
}

/** Where a query's data is right now. */
function diskText(t: TFunction, entry: Entry, info: CacheInfo | null) {
  if (!entry.persists) return t("dev.cache.memoryOnlyOptOut");
  if (info?.savedHashes.includes(entry.hash)) return "on disk";
  return entry.updatedAt > 0
    ? t("dev.cache.saving")
    : t("dev.cache.memoryOnly");
}

// ─── The panel ────────────────────────────────────────────────

export function CachePanel() {
  const { theme, radius, spacing } = useTheme();
  const { t } = useTranslation();
  const [entries, setEntries] = useState(readEntries);
  const [info, setInfo] = useState<CacheInfo | null>(null);
  const [clearing, setClearing] = useState(false);

  const refreshDisk = useCallback(() => {
    getCacheInfo(queryClient)
      .then(setInfo)
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshDisk();
    // The rows follow the cache as it changes; the clock and the saved copy
    // are re-read on a timer.
    // The cache announces changes while other components are rendering (a
    // screen that mounts a query adds it to the cache mid-render), and React
    // does not allow this panel to set state at that moment. The update is
    // queued and runs right after the render, once for any number of changes.
    let alive = true;
    let queued = false;
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        if (alive) setEntries(readEntries());
      });
    });
    const timer = setInterval(() => {
      setEntries(readEntries());
      refreshDisk();
    }, REFRESH_MS);
    return () => {
      alive = false;
      unsubscribe();
      clearInterval(timer);
    };
  }, [refreshDisk]);

  const clear = async () => {
    setClearing(true);
    try {
      await clearCache();
      toast.success(t("dev.cache.cleared"));
    } catch {
      toast.error(t("dev.cache.clearFailed"));
    } finally {
      setClearing(false);
      setEntries(readEntries());
      refreshDisk();
    }
  };

  const stats = [
    t("dev.cache.inMemory", { total: entries.length }),
    info?.saved
      ? t("dev.cache.saved", {
          total: info.savedQueries,
          size: formatSize(info.savedSize),
        })
      : t("dev.cache.nothingSaved"),
    info?.savedAt
      ? t("dev.cache.savedAt", { age: formatAge(t, info.savedAt) })
      : t("dev.cache.neverSaved"),
  ].join(" · ");

  return (
    <Card style={{ gap: spacing.sm }}>
      <Text size="lg" semibold>
        {t("dev.cache.title")}
      </Text>

      <View
        style={{
          maxHeight: WINDOW_HEIGHT,
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor: darkTheme.border,
          backgroundColor: darkTheme.background,
        }}
      >
        <ScrollView
          nestedScrollEnabled
          indicatorStyle="white"
          contentContainerStyle={{ padding: spacing.sm + 2, gap: spacing.sm }}
        >
          {entries.length === 0 ? (
            <Text
              size="xs"
              style={{ fontFamily: MONO, color: darkTheme.textSecondary }}
            >
              {t("dev.cache.empty")}
            </Text>
          ) : (
            entries.map((entry) => (
              <View
                key={entry.hash}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    size="xs"
                    medium
                    numberOfLines={1}
                    style={{ fontFamily: MONO, color: darkTheme.textPrimary }}
                  >
                    {entry.label}
                  </Text>
                  <Text
                    size="xs"
                    numberOfLines={1}
                    style={{ fontFamily: MONO, color: darkTheme.textSecondary }}
                  >
                    {entry.updatedAt > 0
                      ? formatAge(t, entry.updatedAt)
                      : t("dev.cache.noData")}
                    {" · "}
                    {diskText(t, entry, info)}
                  </Text>
                </View>
                <Badge
                  label={entry.state}
                  tone={STATE_TONE[entry.state]}
                  size="sm"
                />
              </View>
            ))
          )}
        </ScrollView>
      </View>

      <Text size="xs" dim>
        {stats}
      </Text>

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Button
            title={t("dev.cache.clear")}
            size="sm"
            variant="gradient"
            gradientColors={[theme.error, theme.error]}
            leftIcon="trash-outline"
            loading={clearing}
            onPress={clear}
          />
        </View>
        {CAN_RELOAD ? (
          <View style={{ flex: 1 }}>
            <Button
              title={t("dev.cache.reload")}
              size="sm"
              variant="outline"
              leftIcon="refresh"
              onPress={reloadApp}
            />
          </View>
        ) : null}
      </View>
    </Card>
  );
}
