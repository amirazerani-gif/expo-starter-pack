/**
 * components/navigation/header.tsx
 * The app header: a back button (when there is somewhere to go back to), the
 * screen title, and on the right the account entry point: an avatar that
 * opens the dashboard when signed in, a "Sign in" button for guests.
 *
 * Use it as the `header` option of any navigator, passing only a title:
 *   <Tabs screenOptions={{ header: ({ options, route }) => (
 *     <AppHeader title={options.title ?? route.name} back={false} />
 *   ) }} />
 *
 * It applies the top safe-area inset itself, so screens beneath it should not
 * add `insets.top`. While the offline banner is showing above it, the banner
 * covers that inset and the header drops its own.
 *
 *   back   true or false to force the back button; omitted, it shows when the
 *          router has history to go back to.
 */
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useIsOffline } from "@/hooks/core/useIsOffline";
import { useMe } from "@/hooks/resources/dev/User.r";
import { useAuthStore } from "@/stores/dev/auth.store";
import { useTheme } from "@/theme";
import { router, useCanGoBack } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const HEADER_HEIGHT = 52;

type AppHeaderProps = {
  title?: string;
  back?: boolean;
};

export function AppHeader({ title, back }: AppHeaderProps) {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const offline = useIsOffline();
  const isAuthenticated = useAuthStore((s) => s.status === "authed");
  const { data: me } = useMe();
  const canGoBack = useCanGoBack();
  const showBack = back ?? canGoBack;

  return (
    <View
      style={{
        paddingTop: offline ? 0 : insets.top,
        backgroundColor: theme.background,
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
      }}
    >
      <View
        style={{
          height: HEADER_HEIGHT,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: spacing.md,
          gap: spacing.sm,
        }}
      >
        {showBack && (
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("common.goBack")}
          >
            <Icon name="arrow-back" size={22} color={theme.textPrimary} />
          </Pressable>
        )}

        <Text size="lg" medium numberOfLines={1} style={{ flex: 1 }}>
          {title}
        </Text>

        {isAuthenticated ? (
          <Pressable
            onPress={() => router.push("/(dashboard)/dev")}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("nav.openDashboard")}
          >
            <Avatar name={me?.name} size={32} />
          </Pressable>
        ) : (
          <Pressable
            onPress={() => router.push("/(auth)/login")}
            hitSlop={8}
            accessibilityRole="button"
            style={{
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.sm,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <Text size="sm" medium>
              {t("common.signIn")}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
