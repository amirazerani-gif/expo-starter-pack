/**
 * hooks/core/useRefreshControl.tsx
 * The themed pull-to-refresh control used by List and RefreshScrollView.
 *
 *   const { refreshControl, pulling } = useRefreshControl(refetch);
 *   <ScrollView refreshControl={refreshControl} />
 *
 * The spinner follows only a pull: it waits for the promise onRefresh returns
 * (refetch does), so a background refetch never makes it appear. Without an
 * onRefresh there is no control.
 */
import { useTheme } from "@/theme";
import React, { useCallback, useState } from "react";
import { RefreshControl } from "react-native";

export function useRefreshControl(onRefresh?: () => void | Promise<unknown>) {
  const { theme } = useTheme();
  const [pulling, setPulling] = useState(false);

  const handleRefresh = useCallback(async () => {
    if (!onRefresh) return;
    setPulling(true);
    try {
      await onRefresh();
    } finally {
      setPulling(false);
    }
  }, [onRefresh]);

  const refreshControl = onRefresh ? (
    <RefreshControl
      refreshing={pulling}
      onRefresh={handleRefresh}
      tintColor={theme.primary}
      colors={[theme.primary]}
      progressBackgroundColor={theme.surface}
    />
  ) : undefined;

  return { refreshControl, pulling };
}
