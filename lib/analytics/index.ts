/**
 * lib/analytics/index.ts
 * The analytics API for the whole app:
 *
 *   analytics.track("report_exported", { format: "pdf" });
 *   analytics.identify(user.id);          // once the signed-in user is known
 *
 * Screen views are tracked by useScreenTracking. Sign-out resets the user
 * here, so the next person on the device is never tied to the last one. A
 * failing adapter never breaks the app.
 */
import { ADAPTERS, ANALYTICS_ENABLED } from "@/analytics/adapters";
import { useAuthStore } from "@/stores/dev/auth.store";
import type { AnalyticsAdapter, AnalyticsProps } from "./types";

let enabled = ANALYTICS_ENABLED;

function each(run: (adapter: AnalyticsAdapter) => void, always = false) {
  if (!enabled && !always) return;
  for (const adapter of ADAPTERS) {
    if (!adapter.isConfigured()) continue;
    try {
      run(adapter);
    } catch (error) {
      if (__DEV__) console.warn(`[analytics] ${adapter.name} failed`, error);
    }
  }
}

export const analytics = {
  track: (event: string, props?: AnalyticsProps) =>
    each((a) => a.track(event, props)),
  screen: (name: string) => each((a) => a.screen(name)),
  identify: (userId: string, traits?: AnalyticsProps) =>
    each((a) => a.identify(userId, traits)),
  reset: () => each((a) => a.reset(), true),
  /** Consent switch. The choice is kept by adapters that support it. */
  setEnabled: (value: boolean) => {
    enabled = value;
    each((a) => a.setEnabled(value), true);
  },
};

useAuthStore.subscribe((state, prev) => {
  if (state.status === "guest" && prev.status !== "guest") analytics.reset();
});
