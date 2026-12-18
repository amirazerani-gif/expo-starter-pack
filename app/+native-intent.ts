/**
 * app/+native-intent.ts
 * Runs on every link that opens the app, before the router acts on it.
 *
 * The link a social provider sends the browser back to is not a screen. The
 * sign-in sheet reads it itself, so the router must ignore it; returning null
 * keeps the app where it is. Without this the router shows "not found" until
 * the sign-in finishes.
 */
import { OAUTH_REDIRECT_PATH } from "@/lib/social/types";

export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}): string | null {
  return path.includes(OAUTH_REDIRECT_PATH) ? null : path;
}
