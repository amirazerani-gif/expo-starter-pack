/**
 * lib/analytics/posthog.ts
 * PostHog product analytics. Configured by EXPO_PUBLIC_POSTHOG_API_KEY and
 * EXPO_PUBLIC_POSTHOG_HOST in .env; with no key it sends nothing. Mobile only.
 * Metro only inlines process.env.EXPO_PUBLIC_X written out in full.
 */
import PostHog from "posthog-react-native";
import { Platform } from "react-native";
import type { AnalyticsAdapter } from "./types";

const API_KEY = process.env.EXPO_PUBLIC_POSTHOG_API_KEY;
const HOST = process.env.EXPO_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

let client: PostHog | null = null;
const posthog = () =>
  (client ??= new PostHog(API_KEY as string, { host: HOST }));

export function posthogAdapter(): AnalyticsAdapter {
  return {
    name: "posthog",
    isConfigured: () => !!API_KEY && Platform.OS !== "web",
    track: (event, props) => posthog().capture(event, props),
    screen: (name) => void posthog().screen(name),
    identify: (userId, traits) => posthog().identify(userId, traits),
    reset: () => posthog().reset(),
    setEnabled: (enabled) =>
      void (enabled ? posthog().optIn() : posthog().optOut()),
  };
}
