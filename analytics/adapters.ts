/**
 * analytics/adapters.ts
 * The one place to choose where analytics events go.
 *
 * An adapter with no keys receives nothing, so the template sends no data until
 * its variables are filled in .env. Set ANALYTICS_ENABLED to false to switch
 * everything off from here, or call analytics.setEnabled(false) at runtime,
 * for example after a user declines consent.
 */
import { consoleAdapter } from "@/lib/analytics/console";
import { posthogAdapter } from "@/lib/analytics/posthog";
import type { AnalyticsAdapter } from "@/lib/analytics/types";

export const ANALYTICS_ENABLED = true;

export const ADAPTERS: AnalyticsAdapter[] = [
  posthogAdapter(),
  consoleAdapter(),
];
