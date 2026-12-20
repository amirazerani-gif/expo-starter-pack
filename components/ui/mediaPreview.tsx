/**
 * components/ui/mediaPreview.tsx
 * ─────────────────────────────────────────────────────────────
 * Full-screen look at a captured photo or video with a retake and a confirm
 * button. It is the preview step of CameraModal and can be used on its own.
 *
 *   <MediaPreview media={asset} onRetake={() => setAsset(null)}
 *                 onConfirm={() => save(asset)} />
 *
 * Props   media      a MediaAsset (image or video)
 *         onRetake   the close button
 *         onConfirm  the check button
 * Video   plays on a loop with the native controls (expo-video).
 * ─────────────────────────────────────────────────────────────
 */
import { Icon } from "@/components/ui/icon";
import type { MediaAsset } from "@/lib/media/types";
import { OVERLAY_COLOR, palette, useTheme } from "@/theme";
import { useVideoPlayer, VideoView } from "expo-video";
import React from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface MediaPreviewProps {
  media: MediaAsset;
  onRetake: () => void;
  onConfirm: () => void;
}

const BUTTON_SIZE = 54;

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = true;
    instance.play();
  });
  return (
    <VideoView
      style={{ flex: 1 }}
      player={player}
      nativeControls
      contentFit="contain"
    />
  );
}

export function MediaPreview({
  media,
  onRetake,
  onConfirm,
}: MediaPreviewProps) {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const button = {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  } as const;

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: palette.black,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      <View style={{ flex: 1, justifyContent: "center" }}>
        {media.type === "video" ? (
          <VideoPreview uri={media.uri} />
        ) : (
          <Image
            source={{ uri: media.uri }}
            style={{ flex: 1 }}
            resizeMode="contain"
          />
        )}
      </View>

      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
        }}
      >
        <Pressable
          onPress={onRetake}
          accessibilityRole="button"
          accessibilityLabel={t("media.retake")}
          style={[button, { backgroundColor: OVERLAY_COLOR }]}
        >
          <Icon name="close" size={26} color={palette.white} />
        </Pressable>
        <Pressable
          onPress={onConfirm}
          accessibilityRole="button"
          accessibilityLabel={t("media.useMedia")}
          style={[button, { backgroundColor: theme.primary }]}
        >
          <Icon name="checkmark" size={28} color={palette.white} />
        </Pressable>
      </View>
    </View>
  );
}
