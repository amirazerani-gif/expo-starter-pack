/**
 * components/navigation/languageSwitcher.tsx
 * Lets the user pick the app language: one chip for "Device language" and
 * one per shipped language (lib/i18n/languages.ts), each named in its own
 * language. It is shown in the menu panel, so guests can reach it too.
 *
 * Switching between a left-to-right and a right-to-left language restarts
 * the app on iOS and Android.
 */
import { Chip } from "@/components/ui/chip";
import { Text } from "@/components/ui/text";
import { useLanguage } from "@/hooks/core/useLanguage";
import { useTheme } from "@/theme";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

export function LanguageSwitcher() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { preference, languages, setLanguage } = useLanguage();

  return (
    <View style={{ gap: spacing.sm }}>
      <Text size="sm" dim>
        {t("language.title")}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <Chip
          label={t("language.system")}
          selected={preference === "system"}
          onPress={() => void setLanguage("system")}
        />
        {languages.map((language) => (
          <Chip
            key={language.code}
            label={language.name}
            selected={preference === language.code}
            onPress={() => void setLanguage(language.code)}
          />
        ))}
      </View>
    </View>
  );
}
