/**
 * app.config.ts
 * Builds on app.json. Anything that depends on .env is added here, so nothing
 * personal is ever written into app.json and committed.
 *
 * Google sign-in on iOS returns to a link whose scheme is derived from the iOS
 * client ID, so the scheme is added from EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID.
 * Rebuild the native app after changing that variable.
 */
import type { ConfigContext, ExpoConfig } from "expo/config";

/** Same rule as social/providers.ts. The config loader cannot import app files. */
function googleIosScheme(clientId?: string) {
  const id = clientId?.split(".")[0];
  return id ? `com.googleusercontent.apps.${id}` : undefined;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const schemes = [config.scheme ?? []].flat();
  const google = googleIosScheme(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  return {
    ...config,
    name: config.name ?? "",
    slug: config.slug ?? "",
    scheme: google ? [...schemes, google] : schemes,
  };
};
