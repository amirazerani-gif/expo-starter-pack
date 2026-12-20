/**
 * screens/dev/dashboard/DashboardHomeScreen.tsx
 * Home of the demo dashboard: the signed-in user, the cache panel, links to
 * the two demo screens and sign out. Example-only: safe to delete with the
 * rest of screens/dev and app/(dashboard)/dev.
 *
 * Every card names the file it is built from.
 */
import { CachePanel } from "@/components/dev/cachePanel";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import { useLogout } from "@/hooks/resources/dev/Auth.r";
import { useMe } from "@/hooks/resources/dev/User.r";
import { useTheme } from "@/theme";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { RefreshScrollView } from "@/components/ui/refreshScrollView";
import { HomeSkeleton } from "@/components/skeleton/dev/HomeSkeleton";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function DashboardHomeScreen() {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data: me, isLoading, refetch } = useMe();
  const { mutate: logout, isPending } = useLogout();

  return (
    <RefreshScrollView
      onRefresh={refetch}
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{
        padding: spacing.md,
        paddingBottom: insets.bottom + spacing.md,
        gap: spacing.md,
      }}
    >
      <Card style={{ gap: spacing.sm }}>
        {isLoading ? (
          <HomeSkeleton />
        ) : (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            <Avatar name={me?.name} size="lg" />
            <View style={{ flex: 1 }}>
              <Text medium>{me?.name}</Text>
              <Text size="sm" dim>
                {me?.email}
              </Text>
            </View>
          </View>
        )}
        <Text size="xs" dim>
          {t("dev.dashboard.meSource")}
        </Text>
      </Card>

      <CachePanel />

      <Card style={{ gap: spacing.sm }}>
        <Text size="lg" semibold>
          {t("dev.dashboard.itemsTitle")}
        </Text>
        <Text size="sm" dim>
          {t("dev.dashboard.itemsText")}
        </Text>
        <Button
          title={t("dev.dashboard.openItems")}
          rightIcon="arrow-forward"
          onPress={() => router.push("/(dashboard)/dev/items")}
        />
        <Text size="xs" dim>
          screens/dev/dashboard/DashboardItemsScreen.tsx,
          hooks/resources/dev/Items.r.ts
        </Text>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text size="lg" semibold>
          {t("dev.dashboard.profileTitle")}
        </Text>
        <Text size="sm" dim>
          {t("dev.dashboard.profileText")}
        </Text>
        <Button
          title={t("dev.dashboard.openProfile")}
          rightIcon="arrow-forward"
          onPress={() => router.push("/(dashboard)/dev/profile")}
        />
        <Text size="xs" dim>
          screens/dev/dashboard/DashboardProfileScreen.tsx,
          hooks/resources/dev/User.r.ts
        </Text>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text size="lg" semibold>
          {t("dev.dashboard.sessionTitle")}
        </Text>
        <Text size="sm" dim>
          {t("dev.dashboard.sessionText")}
        </Text>
        <Button
          title={t("common.signOut")}
          variant="outline"
          loading={isPending}
          onPress={() => logout()}
        />
        <Text size="xs" dim>
          useLogout(): hooks/resources/dev/Auth.r.ts
        </Text>
      </Card>

      <Text size="xs" dim>
        {t("dev.dashboard.mockNote")}
      </Text>
    </RefreshScrollView>
  );
}
