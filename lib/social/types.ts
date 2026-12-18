/**
 * lib/social/types.ts
 * The one shape every social provider adapter follows.
 *
 * An adapter runs its own sign-in and returns an ID token. The app sends that
 * token to POST /v1/auth/social, so the backend has a single code path for
 * every provider: verify the token, find or create the user, return a token.
 */
import type { IconName } from "@/components/ui/icon";
import type { JsonBody } from "@/api/types";
import type { ReactElement } from "react";

/** Provider ids the backend accepts. Follows the enum in openapi.yaml. */
export type SocialProviderId = JsonBody<"/v1/auth/social", "post">["provider"];

export type SocialCredential = {
  provider: SocialProviderId;
  idToken: string;
  /** Only when the provider hands over a name at sign-in (Apple, first time). */
  name?: string;
};

export type SocialProvider = {
  id: SocialProviderId;
  label: string;
  icon?: IconName;
  /** False hides the provider, e.g. on a platform it does not support. */
  isAvailable: () => Promise<boolean>;
  signIn: () => Promise<SocialCredential>;
  /** A provider that must use its own native button supplies it here. */
  renderButton?: (props: {
    onPress: () => void;
    disabled: boolean;
  }) => ReactElement;
};

/** Path of the link a provider sends the browser back to, e.g. scheme:/oauthredirect. */
export const OAUTH_REDIRECT_PATH = "oauthredirect";

/** Thrown when the user closes the sign-in sheet. Not an error to show. */
export class SocialCancelledError extends Error {
  constructor() {
    super("Sign-in cancelled");
    this.name = "SocialCancelledError";
  }
}
