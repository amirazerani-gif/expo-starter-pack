/**
 * components/ui/list.tsx
 * ─────────────────────────────────────────────────────────────
 * A FlatList with loading, empty and error states, pull to refresh and the
 * usual performance settings already done. It takes state as props and never
 * fetches, so it works with any data source.
 *
 *   Infinite scroll (default): loads the next page near the end.
 *   <List data={items} keyExtractor={(i) => String(i.id)}
 *         renderItem={({ item }) => <Row item={item} />}
 *         isLoading={isLoading} isError={isError} onRefresh={refetch}
 *         hasNextPage={hasNextPage} isFetchingNextPage={isFetchingNextPage}
 *         isFetchNextPageError={isFetchNextPageError} onLoadMore={fetchNextPage}
 *         skeleton={<ItemsSkeleton />} />
 *
 *   Manual pages: one page at a time, with previous and next buttons.
 *   <List mode="pages" page={page} pageCount={lastPage}
 *         onPageChange={setPage} isPageLoading={isFetching} ... />
 *
 * Props   data, renderItem, keyExtractor, header, contentContainerStyle,
 *         isLoading (first load), isError + errorMessage + onRetry,
 *         onRefresh (enables pull to refresh; return the promise, as refetch
 *         does, so the spinner follows only a pull and not background
 *         refetches), skeleton (shown while isLoading), empty (replaces the
 *         empty state) or emptyIcon / emptyTitle / emptyText,
 *         itemHeight (rows of one fixed height and no header: lets the list
 *         skip measuring rows. Ignored when a header is set).
 * Rows    keep renderItem cheap and wrap row components in React.memo.
 * ─────────────────────────────────────────────────────────────
 */
import { useRefreshControl } from "@/hooks/core/useRefreshControl";
import { useTheme } from "@/theme";
import React, { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  View,
  type ListRenderItem,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { moderateScale } from "react-native-size-matters";
import { Button } from "./button";
import { Icon, type IconName } from "./icon";
import { Text } from "./text";

interface BaseProps<T> {
  data: T[];
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T, index: number) => string;
  header?: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  onRefresh?: () => void | Promise<unknown>;
  skeleton?: React.ReactNode;
  empty?: React.ReactNode;
  emptyIcon?: IconName;
  emptyTitle?: string;
  emptyText?: string;
  itemHeight?: number;
}

export interface InfiniteListProps<T> extends BaseProps<T> {
  mode?: "infinite";
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  isFetchNextPageError?: boolean;
  onLoadMore: () => void;
}

export interface PagedListProps<T> extends BaseProps<T> {
  mode: "pages";
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  isPageLoading?: boolean;
}

export type ListProps<T> = InfiniteListProps<T> | PagedListProps<T>;

function ListState({
  icon,
  title,
  text,
  actionLabel,
  onAction,
}: {
  icon: IconName;
  title: string;
  text?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { theme, spacing } = useTheme();
  return (
    <View
      style={{
        alignItems: "center",
        gap: spacing.sm,
        paddingVertical: spacing.xl,
        paddingHorizontal: spacing.md,
      }}
    >
      <Icon name={icon} size={moderateScale(32)} color={theme.textTertiary} />
      <Text medium>{title}</Text>
      {text ? (
        <Text size="sm" dim style={{ textAlign: "center" }}>
          {text}
        </Text>
      ) : null}
      {onAction && actionLabel ? (
        <Button
          title={actionLabel}
          variant="outline"
          size="sm"
          onPress={onAction}
        />
      ) : null}
    </View>
  );
}

function InlineError({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
        paddingVertical: spacing.sm,
      }}
    >
      <Text size="sm" style={{ flex: 1, color: theme.error }}>
        {message}
      </Text>
      {onRetry ? (
        <Button
          title={t("common.retry")}
          variant="ghost"
          size="sm"
          onPress={onRetry}
        />
      ) : null}
    </View>
  );
}

function Pager({
  page,
  pageCount,
  onPageChange,
  disabled,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  disabled: boolean;
}) {
  const { spacing } = useTheme();
  const { t } = useTranslation();
  if (pageCount <= 1) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: spacing.md,
      }}
    >
      <Button
        title={t("common.previous")}
        variant="outline"
        size="sm"
        leftIcon="chevron-back"
        disabled={disabled || page <= 1}
        onPress={() => onPageChange(page - 1)}
      />
      <Text size="sm" dim>
        {t("common.pageOf", { page, total: pageCount })}
      </Text>
      <Button
        title={t("common.next")}
        variant="outline"
        size="sm"
        rightIcon="chevron-forward"
        disabled={disabled || page >= pageCount}
        onPress={() => onPageChange(page + 1)}
      />
    </View>
  );
}

export function List<T>(props: ListProps<T>) {
  const {
    data,
    renderItem,
    keyExtractor,
    header,
    contentContainerStyle,
    isLoading = false,
    isError = false,
    errorMessage,
    onRetry,
    onRefresh,
    skeleton,
    empty,
    emptyIcon = "file-tray-outline",
    emptyTitle,
    emptyText,
    itemHeight,
  } = props;
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const listRef = useRef<FlatList<T>>(null);
  const { refreshControl, pulling } = useRefreshControl(onRefresh);
  const hasData = data.length > 0;
  const gap = spacing.sm;
  const retry = onRetry ?? onRefresh;
  const paged = props.mode === "pages";

  const handleEndReached = () => {
    if (props.mode === "pages") return;
    if (!hasData || pulling) return;
    if (!props.hasNextPage || props.isFetchingNextPage) return;
    if (props.isFetchNextPageError) return;
    props.onLoadMore();
  };

  const handlePageChange = (page: number) => {
    if (props.mode !== "pages") return;
    props.onPageChange(page);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const Separator = useCallback(() => <View style={{ height: gap }} />, [gap]);

  const emptyNode = isLoading ? (
    (skeleton ?? (
      <View style={{ padding: spacing.lg }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    ))
  ) : isError ? (
    <ListState
      icon="alert-circle-outline"
      title={t("common.loadFailedTitle")}
      text={errorMessage ?? t("common.loadFailed")}
      actionLabel={retry ? t("common.retry") : undefined}
      onAction={retry}
    />
  ) : (
    (empty ?? (
      <ListState
        icon={emptyIcon}
        title={emptyTitle ?? t("common.nothingHere")}
        text={emptyText}
      />
    ))
  );

  const headerNode =
    header || (isError && hasData) ? (
      <View>
        {header}
        {isError && hasData ? (
          <InlineError
            message={errorMessage ?? t("common.loadFailed")}
            onRetry={retry}
          />
        ) : null}
      </View>
    ) : undefined;

  const footerNode =
    props.mode === "pages" ? (
      <Pager
        page={props.page}
        pageCount={props.pageCount}
        onPageChange={handlePageChange}
        disabled={!!props.isPageLoading}
      />
    ) : props.isFetchNextPageError ? (
      <InlineError
        message={t("common.loadMoreFailed")}
        onRetry={props.onLoadMore}
      />
    ) : props.isFetchingNextPage ? (
      <View style={{ paddingVertical: spacing.md }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    ) : undefined;

  return (
    <FlatList
      ref={listRef}
      data={data}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={headerNode}
      ListEmptyComponent={<>{emptyNode}</>}
      ListFooterComponent={footerNode}
      contentContainerStyle={contentContainerStyle}
      style={{ opacity: paged && props.isPageLoading && hasData ? 0.5 : 1 }}
      refreshControl={refreshControl}
      onEndReached={paged ? undefined : handleEndReached}
      onEndReachedThreshold={0.5}
      initialNumToRender={10}
      maxToRenderPerBatch={10}
      windowSize={9}
      updateCellsBatchingPeriod={50}
      removeClippedSubviews={Platform.OS === "android"}
      getItemLayout={
        itemHeight && !header
          ? (_, index) => ({
              length: itemHeight,
              offset: (itemHeight + gap) * index,
              index,
            })
          : undefined
      }
    />
  );
}
