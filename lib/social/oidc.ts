/**
 * lib/social/oidc.ts
 * Sign-in for any OpenID Connect provider: Google, Microsoft, Okta, Auth0...
 * Opens the system browser sheet, runs the authorization code flow with PKCE,
 * and returns the provider's ID token.
 *
 * Adding a provider is configuration only: see social/providers.ts.
 * The redirect URI's scheme must be listed in the "scheme" array of app.json,
 * and the build must be a development build (Expo Go cannot register it).
 */
import type { IconName } from "@/components/ui/icon";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import {
  SocialCancelledError,
  type SocialCredential,
  type SocialProvider,
  type SocialProviderId,
} from "./types";

type PerPlatform = { ios?: string; android?: string };

type OidcOptions = {
  id: SocialProviderId;
  label: string;
  icon?: IconName;
  /** Base URL that serves /.well-known/openid-configuration. */
  issuer: string;
  /** Client ID per platform. The provider is hidden where it is missing. */
  clientId: PerPlatform;
  /** Redirect URI per platform. */
  redirectUri: PerPlatform;
  scopes?: string[];
};

type Discovery = { authorization_endpoint: string; token_endpoint: string };

const discoveryCache = new Map<string, Promise<Discovery>>();

function discover(issuer: string): Promise<Discovery> {
  let found = discoveryCache.get(issuer);
  if (!found) {
    found = fetch(`${issuer}/.well-known/openid-configuration`)
      .then((res) => res.json() as Promise<Discovery>)
      .catch((error) => {
        discoveryCache.delete(issuer);
        throw error;
      });
    discoveryCache.set(issuer, found);
  }
  return found;
}

const base64Url = (value: string) =>
  value.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function randomString(bytes: number) {
  const buffer = await Crypto.getRandomBytesAsync(bytes);
  return Array.from(buffer, (b) => b.toString(16).padStart(2, "0")).join("");
}

const form = (params: Record<string, string>) =>
  Object.entries(params)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

/** The redirect scheme must be registered, or the sheet never returns. */
function assertSchemeRegistered(redirectUri: string) {
  if (!__DEV__) return;
  const scheme = redirectUri.split(":")[0];
  const registered = [Constants.expoConfig?.scheme ?? []].flat();
  if (!registered.includes(scheme))
    throw new Error(
      `Add "${scheme}" to the "scheme" array in app.json and rebuild the app.`,
    );
}

export function oidcProvider(options: OidcOptions): SocialProvider {
  const platform =
    Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : null;
  const clientId = platform && options.clientId[platform];
  const redirectUri = platform && options.redirectUri[platform];

  return {
    id: options.id,
    label: options.label,
    icon: options.icon,
    isAvailable: async () => !!(clientId && redirectUri),

    async signIn(): Promise<SocialCredential> {
      if (!clientId || !redirectUri)
        throw new Error(
          `${options.label} is not configured for this platform.`,
        );
      assertSchemeRegistered(redirectUri);

      const discovery = await discover(options.issuer);
      const verifier = await randomString(32);
      const state = await randomString(16);
      const challenge = base64Url(
        await Crypto.digestStringAsync(
          Crypto.CryptoDigestAlgorithm.SHA256,
          verifier,
          { encoding: Crypto.CryptoEncoding.BASE64 },
        ),
      );

      const url = `${discovery.authorization_endpoint}?${form({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: (options.scopes ?? ["openid", "email", "profile"]).join(" "),
        code_challenge: challenge,
        code_challenge_method: "S256",
        state,
      })}`;

      const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
      if (result.type !== "success") throw new SocialCancelledError();

      const { queryParams } = Linking.parse(result.url);
      if (queryParams?.error) throw new Error(String(queryParams.error));
      if (queryParams?.state !== state || typeof queryParams.code !== "string")
        throw new Error("Invalid sign-in response.");

      const response = await fetch(discovery.token_endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form({
          grant_type: "authorization_code",
          code: queryParams.code,
          client_id: clientId,
          redirect_uri: redirectUri,
          code_verifier: verifier,
        }),
      });
      const json = (await response.json()) as {
        id_token?: string;
        error_description?: string;
        error?: string;
      };
      if (!response.ok || !json.id_token)
        throw new Error(
          json.error_description ?? json.error ?? "Sign-in failed.",
        );

      return { provider: options.id, idToken: json.id_token };
    },
  };
}
