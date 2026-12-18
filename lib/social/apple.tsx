/**
 * lib/social/apple.tsx
 * Sign in with Apple through the native iOS sheet. iOS only: the provider is
 * hidden on every other platform. Apple requires its own button, so this
 * adapter supplies it.
 */
import { useTheme } from "@/theme";
import { controlMetrics } from "@/theme/sizes";
import * as AppleAuthentication from "expo-apple-authentication";
import { Platform } from "react-native";
import { SocialCancelledError, type SocialProvider } from "./types";

function AppleButton({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled: boolean;
}) {
  const { isDark, radius } = useTheme();
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        isDark
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={radius.md}
      style={{
        height: controlMetrics("md").height,
        opacity: disabled ? 0.5 : 1,
      }}
      onPress={disabled ? () => undefined : onPress}
    />
  );
}

export function appleProvider(): SocialProvider {
  return {
    id: "apple",
    label: "Apple",
    isAvailable: () =>
      Platform.OS === "ios"
        ? AppleAuthentication.isAvailableAsync()
        : Promise.resolve(false),

    async signIn() {
      try {
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        });
        if (!credential.identityToken)
          throw new Error("Apple returned no identity token.");
        const name = [
          credential.fullName?.givenName,
          credential.fullName?.familyName,
        ]
          .filter(Boolean)
          .join(" ");
        return {
          provider: "apple",
          idToken: credential.identityToken,
          ...(name ? { name } : {}),
        };
      } catch (error) {
        if ((error as { code?: string }).code === "ERR_REQUEST_CANCELED")
          throw new SocialCancelledError();
        throw error;
      }
    },

    renderButton: (props) => <AppleButton {...props} />,
  };
}
