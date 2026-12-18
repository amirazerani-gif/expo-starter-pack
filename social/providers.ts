/**
 * social/providers.ts
 * The one place to choose which social logins the app offers.
 * The list order is the order of the buttons. Remove an entry to hide it.
 *
 * Google is wired through the generic OpenID helper. To add Microsoft,
 * LinkedIn, Okta or any other OpenID provider, add another oidcProvider({...})
 * with its issuer URL and client ID, and add its id to the provider enum in
 * openapi.yaml. Apple has its own native adapter.
 *
 * Client IDs come from .env. Metro only inlines process.env.EXPO_PUBLIC_X
 * written out in full, so read each variable by its full name.
 */
import { appleProvider } from "@/lib/social/apple";
import { oidcProvider } from "@/lib/social/oidc";
import { OAUTH_REDIRECT_PATH, type SocialProvider } from "@/lib/social/types";
import Constants from "expo-constants";

const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const GOOGLE_ANDROID_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;

/** Google's iOS redirect scheme is the client ID, reversed (same rule as app.config.ts). */
const iosScheme = GOOGLE_IOS_CLIENT_ID
  ? `com.googleusercontent.apps.${GOOGLE_IOS_CLIENT_ID.split(".")[0]}`
  : undefined;

export const PROVIDERS: SocialProvider[] = [
  oidcProvider({
    id: "google",
    label: "Google",
    icon: "logo-google",
    issuer: "https://accounts.google.com",
    clientId: { ios: GOOGLE_IOS_CLIENT_ID, android: GOOGLE_ANDROID_CLIENT_ID },
    redirectUri: {
      ios: iosScheme && `${iosScheme}:/${OAUTH_REDIRECT_PATH}`,
      android: `${Constants.expoConfig?.android?.package}:/${OAUTH_REDIRECT_PATH}`,
    },
  }),
  appleProvider(),
];
