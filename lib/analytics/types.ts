/**
 * lib/analytics/types.ts
 * The one shape every analytics adapter follows. App code never imports a
 * vendor package: it calls `analytics` (lib/analytics) and the adapters listed
 * in analytics/adapters.ts do the sending.
 */
export type AnalyticsProps = Record<string, string | number | boolean | null>;

export type AnalyticsAdapter = {
  name: string;
  /** False while the adapter has no keys; it then receives nothing. */
  isConfigured: () => boolean;
  track: (event: string, props?: AnalyticsProps) => void;
  screen: (name: string) => void;
  identify: (userId: string, traits?: AnalyticsProps) => void;
  /** Forget the current user, so the next person starts clean. */
  reset: () => void;
  /** Consent switch: false stops sending and remembers the choice. */
  setEnabled: (enabled: boolean) => void;
};
