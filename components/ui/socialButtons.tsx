/**
 * components/ui/socialButtons.tsx
 * One button per provider in social/providers.ts that is available on this
 * device. It runs the provider's sign-in and hands the result to onCredential;
 * it knows nothing about the API, so it can go on any screen.
 *
 *   <SocialButtons onCredential={(c) => mutate(c)} onError={setError} />
 *
 * Renders nothing when no provider is available. A closed sheet is not an
 * error and is ignored.
 */
import { Button } from "@/components/ui/button";
import { PROVIDERS } from "@/social/providers";
import {
  SocialCancelledError,
  type SocialCredential,
  type SocialProvider,
} from "@/lib/social/types";
import { useTheme } from "@/theme";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

type Props = {
  onCredential: (credential: SocialCredential) => void;
  onError?: (error: unknown) => void;
  disabled?: boolean;
};

export function SocialButtons({ onCredential, onError, disabled }: Props) {
  const { spacing } = useTheme();
  const { t } = useTranslation();
  const [available, setAvailable] = useState<SocialProvider[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all(PROVIDERS.map((p) => p.isAvailable().catch(() => false))).then(
      (flags) => {
        if (alive) setAvailable(PROVIDERS.filter((_, i) => flags[i]));
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  async function run(provider: SocialProvider) {
    setBusy(provider.id);
    try {
      onCredential(await provider.signIn());
    } catch (error) {
      if (!(error instanceof SocialCancelledError)) onError?.(error);
    } finally {
      setBusy(null);
    }
  }

  if (available.length === 0) return null;
  const locked = !!disabled || busy !== null;

  return (
    <View style={{ gap: spacing.sm }}>
      {available.map((provider) =>
        provider.renderButton ? (
          <View key={provider.id}>
            {provider.renderButton({
              onPress: () => void run(provider),
              disabled: locked,
            })}
          </View>
        ) : (
          <Button
            key={provider.id}
            variant="outline"
            title={t("auth.continueWith", { provider: provider.label })}
            leftIcon={provider.icon}
            loading={busy === provider.id}
            disabled={locked}
            onPress={() => void run(provider)}
          />
        ),
      )}
    </View>
  );
}
