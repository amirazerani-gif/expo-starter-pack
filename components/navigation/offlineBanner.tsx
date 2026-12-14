/**
 * components/navigation/offlineBanner.tsx
 * A permanent warning strip across the top of the app while the device is
 * offline. It is mounted once in app/_layout.tsx, above every header and
 * every route group, and disappears when the connection returns.
 *
 * It applies the top safe-area inset itself. While it is visible, AppHeader
 * drops its own top inset (it reads useIsOffline()), so the status bar area
 * is padded once.
 *
 * Offline, requests pause instead of failing: screens keep their cached data
 * and queries resume by themselves on reconnect.
 */
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useIsOffline } from "@/hooks/core/useIsOffline";
import { palette, useTheme } from "@/theme";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function OfflineBanner() {
  const offline = useIsOffline();
  const { t } = useTranslation();
  const { theme, spacing } = useTheme();
  const insets = useSafeAreaInsets();

  if (!offline) return null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{ backgroundColor: theme.warning, paddingTop: insets.top }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
        }}
      >
        <Icon name="cloud-offline-outline" size={18} color={palette.black} />
        <Text size="sm" medium style={{ flex: 1, color: palette.black }}>
          {t("offline.banner")}
        </Text>
      </View>
    </View>
  );
}
