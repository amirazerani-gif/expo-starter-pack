/**
 * app/_layout.tsx
 * Root layout: the app's global setup and provider tree.
 *
 * Boot sequence: the splash screen stays visible until fonts are loaded and
 * the stored auth token has been read (`hydrate()`), so route guards never
 * see an undetermined auth state. /me loads later, in the background.
 * The fonts to load are `appFonts` in theme/typography.ts.
 *
 * Provider tree: gestures > query client (restores the saved cache, then keeps
 * it saved, see lib/cache/persist.ts) > safe area > navigation theme.
 * <ErrorToastListener /> and <ToastHost /> sit inside it to display global
 * errors.
 *
 * Offline: the app stays usable. Requests pause instead of failing, screens
 * keep their cached data, and <OfflineBanner /> shows a warning strip above
 * every header until the connection returns.
 *
 * To add a global provider, wrap it inside RootLayoutNav. Register new
 * top-level route groups as <Stack.Screen /> entries below.
 */
import { syncStartupDirection } from "@/lib/i18n";
import { OfflineBanner } from "@/components/navigation/offlineBanner";
import { ToastHost } from "@/components/ui/toast";
import { ErrorToastListener } from "@/hooks/core/useErrorListener";
import { useScreenTracking } from "@/hooks/core/useScreenTracking";
import { useSystemLanguageSync } from "@/hooks/core/useLanguage";
import { persistOptions } from "@/lib/cache/persist";
import { queryClient, useAppFocus } from "@/lib/queryClient";
import { useAuthStore } from "@/stores/dev/auth.store";
import { appFonts } from "@/theme";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { useColorScheme, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

// Silence console output in production builds.
if (!__DEV__) {
  console.log = () => {};
  console.warn = () => {};
  console.error = () => {};
}

export { ErrorBoundary } from "expo-router";
export const unstable_settings = {
  anchor: "(tabs)",
};

SplashScreen.preventAutoHideAsync();

// ─── Root ─────────────────────────────────────────────────────
// Gates rendering on fonts and the auth token; hides the splash when both are ready.
export default function RootLayout() {
  const [loaded, error] = useFonts(appFonts);
  const authStatus = useAuthStore((s) => s.status);

  useEffect(() => {
    void useAuthStore.getState().hydrate();
  }, []);

  useEffect(() => {
    syncStartupDirection();
  }, []);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  const ready = loaded && authStatus !== "loading";
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return <RootLayoutNav />;
}

// ─── Nav tree ─────────────────────────────────────────────────
// Providers, the offline banner, the root Stack and the global error toasts.
function RootLayoutNav() {
  const colorScheme = useColorScheme();
  useAppFocus();
  useScreenTracking();
  useSystemLanguageSync();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
      >
        <SafeAreaProvider>
          <ThemeProvider
            value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
          >
            <View style={{ flex: 1 }}>
              <OfflineBanner />
              <View style={{ flex: 1 }}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    gestureEnabled: true,
                    gestureDirection: "horizontal",
                    animation: "slide_from_right",
                  }}
                >
                  <Stack.Screen
                    name="(tabs)"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="(auth)"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="(dashboard)"
                    options={{ headerShown: false }}
                  />
                  <Stack.Screen
                    name="modal"
                    options={{ presentation: "modal" }}
                  />
                </Stack>
              </View>
            </View>
            <ErrorToastListener />
            <ToastHost />
          </ThemeProvider>
        </SafeAreaProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}
