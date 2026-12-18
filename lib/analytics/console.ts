/**
 * lib/analytics/console.ts
 * Prints every event in development, so the wiring can be checked without an
 * analytics account. Never active in a production build.
 */
import type { AnalyticsAdapter } from "./types";

const log = (...args: unknown[]) => console.log("[analytics]", ...args);

export function consoleAdapter(): AnalyticsAdapter {
  return {
    name: "console",
    isConfigured: () => __DEV__,
    track: (event, props) => log("track", event, props ?? ""),
    screen: (name) => log("screen", name),
    identify: (userId) => log("identify", userId),
    reset: () => log("reset"),
    setEnabled: (enabled) => log("enabled", enabled),
  };
}
