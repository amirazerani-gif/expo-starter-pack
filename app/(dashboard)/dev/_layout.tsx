/**
 * app/(dashboard)/dev/_layout.tsx
 * Navigator for the `dev` dashboard group (example only). A Stack that uses
 * the app header, so each screen only sets a title. Swap the Stack for
 * <Tabs> or a drawer here if the group needs different navigation. The auth
 * guard lives one level up and needs no changes.
 */
import { AppHeader } from "@/components/navigation/header";
import { Stack } from "expo-router";
import { useTranslation } from "react-i18next";

export default function DevLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        header: ({ options, route }) => (
          <AppHeader title={options.title ?? route.name} />
        ),
        gestureEnabled: true,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="index" options={{ title: t("nav.dashboard") }} />
      <Stack.Screen name="items" options={{ title: t("dev.nav.items") }} />
      <Stack.Screen name="profile" options={{ title: t("dev.nav.profile") }} />
    </Stack>
  );
}
