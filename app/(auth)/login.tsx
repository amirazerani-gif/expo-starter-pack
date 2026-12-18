/**
 * app/(auth)/login.tsx
 * Sign-in screen, wired to useLogin(). Replace the fields to match your
 * backend's credentials.
 *
 * Errors: a 4xx is shown inline (per-field when the server names the field,
 * otherwise as one message under the form). 5xx and network failures are
 * toasted globally and not shown here.
 *
 * Navigation: the effect below is the only place that leaves this screen,
 * so it works after a successful login and when the screen is opened while
 * already signed in. The dashboard guard then picks the final group.
 */
import { isApiError } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { SocialButtons } from "@/components/ui/socialButtons";
import { useLogin, useSocialLogin } from "@/hooks/resources/dev/Auth.r";
import { useAuthStore } from "@/stores/dev/auth.store";
import { useTheme } from "@/theme";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

export default function LoginScreen() {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.status === "authed");

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const { mutate, isPending, error } = useLogin();
  const social = useSocialLogin();
  const [socialError, setSocialError] = useState<string | null>(null);

  const failure = error ?? social.error;
  const inline = isApiError(failure) && failure.status < 500 ? failure : null;
  const fieldErrors = inline?.fieldErrors ?? {};
  const hasFieldError = !!(fieldErrors.login || fieldErrors.password);
  const generalError =
    socialError ?? (inline && !hasFieldError ? inline.message : null);

  useEffect(() => {
    if (isAuthenticated) router.replace("/(dashboard)/dev");
  }, [isAuthenticated]);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        padding: spacing.lg,
        gap: spacing.md,
        backgroundColor: theme.background,
      }}
    >
      <Text size="xl" bold>
        {t("common.signIn")}
      </Text>

      <Input
        label={t("auth.email")}
        placeholder={t("auth.emailPlaceholder")}
        leftIcon="mail-outline"
        value={login}
        onChangeText={setLogin}
        keyboardType="email-address"
        autoCapitalize="none"
        error={fieldErrors.login}
      />

      <Input
        label={t("auth.password")}
        placeholder={t("auth.passwordPlaceholder")}
        leftIcon="lock-closed-outline"
        showPasswordToggle
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
      />

      {generalError && (
        <Text size="xs" style={{ color: theme.error }}>
          {generalError}
        </Text>
      )}

      <Button
        title={t("common.signIn")}
        loading={isPending}
        loadingTitle={t("common.signingIn")}
        onPress={() => {
          setSocialError(null);
          mutate({ login, password });
        }}
      />

      <SocialButtons
        disabled={isPending || social.isPending}
        onCredential={(credential) => {
          setSocialError(null);
          social.mutate({
            provider: credential.provider,
            id_token: credential.idToken,
            ...(credential.name ? { name: credential.name } : {}),
          });
        }}
        onError={() => setSocialError(t("auth.socialFailed"))}
      />
    </View>
  );
}
