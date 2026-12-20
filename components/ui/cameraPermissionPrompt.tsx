/**
 * components/ui/cameraPermissionPrompt.tsx
 * ─────────────────────────────────────────────────────────────
 * The screen CameraModal and ScannerModal show until the camera is allowed.
 * It asks with the system dialog; once the system will not ask again, the
 * button opens the app's settings instead.
 *
 *   <CameraPermissionPrompt
 *     icon="camera-outline"
 *     title={t("media.cameraAccessTitle")}
 *     message={t("media.cameraAccessPhoto")}
 *     canAskAgain={access.canAskAgain}
 *     onRequest={access.request}
 *     onClose={onClose}
 *   />
 *
 * Props   icon, title, message, canAskAgain, onRequest, onClose
 * ─────────────────────────────────────────────────────────────
 */
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/theme";
import React from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface CameraPermissionPromptProps {
  icon: IconName;
  title: string;
  message: string;
  canAskAgain: boolean;
  onRequest: () => void;
  onClose: () => void;
}

export function CameraPermissionPrompt({
  icon,
  title,
  message,
  canAskAgain,
  onRequest,
  onClose,
}: CameraPermissionPromptProps) {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: spacing.md,
        padding: spacing.lg,
        paddingTop: spacing.lg + insets.top,
        paddingBottom: spacing.lg + insets.bottom,
        backgroundColor: theme.background,
      }}
    >
      <Icon name={icon} size={48} color={theme.primary} />
      <Text size="lg" bold style={{ textAlign: "center" }}>
        {title}
      </Text>
      <Text dim style={{ textAlign: "center" }}>
        {message}
      </Text>
      <View style={{ alignSelf: "stretch", gap: spacing.sm }}>
        <Button
          title={canAskAgain ? t("media.allowAccess") : t("media.openSettings")}
          onPress={canAskAgain ? onRequest : () => Linking.openSettings()}
        />
        <Button title={t("common.cancel")} variant="ghost" onPress={onClose} />
      </View>
    </View>
  );
}
