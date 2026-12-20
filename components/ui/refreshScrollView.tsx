/**
 * components/ui/refreshScrollView.tsx
 * ─────────────────────────────────────────────────────────────
 * A ScrollView with pull to refresh built in.
 *
 *   <RefreshScrollView onRefresh={refetch}>
 *     ...
 *   </RefreshScrollView>
 *
 * Props   everything ScrollView accepts, plus onRefresh. Return the promise
 *         (refetch does) so the spinner follows only a pull. With no
 *         onRefresh it is a plain ScrollView. The ref points at the
 *         ScrollView.
 * Use it for a screen that is not a list and whose data can be refreshed.
 * For a long collection use List.
 * ─────────────────────────────────────────────────────────────
 */
import { useRefreshControl } from "@/hooks/core/useRefreshControl";
import React from "react";
import { ScrollView, type ScrollViewProps } from "react-native";

export interface RefreshScrollViewProps extends Omit<
  ScrollViewProps,
  "refreshControl"
> {
  onRefresh?: () => void | Promise<unknown>;
}

export const RefreshScrollView = React.forwardRef<
  React.ComponentRef<typeof ScrollView>,
  RefreshScrollViewProps
>(function RefreshScrollView({ onRefresh, ...rest }, ref) {
  const { refreshControl } = useRefreshControl(onRefresh);
  return <ScrollView ref={ref} refreshControl={refreshControl} {...rest} />;
});
