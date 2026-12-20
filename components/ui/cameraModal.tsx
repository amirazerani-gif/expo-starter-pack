/**
 * components/ui/cameraModal.tsx
 * ─────────────────────────────────────────────────────────────
 * A full-screen camera. It takes photos and records video, switches between
 * the front and back camera, and can open the device gallery. What was taken
 * is handed to the parent; nothing is uploaded or saved here.
 *
 *   <CameraModal
 *     visible={open}
 *     onClose={() => setOpen(false)}
 *     onCapture={(assets) => setPhoto(assets[0])}
 *   />
 *   <CameraModal modes={["photo", "video"]} gallery preview ... />
 *
 * Props   visible, onClose
 *         onCapture     receives MediaAsset[] (one asset, or several from
 *                       the gallery when galleryMultiple is on)
 *         modes         "photo" and/or "video". Default ["photo"]. With both,
 *                       a Photo | Video switcher shows above the shutter; in
 *                       video the shutter starts and stops the recording.
 *         facing        starting camera: back (default) | front
 *         allowFlip     show the switch-camera button (default true)
 *         gallery       show a gallery button that uses pickMedia (default
 *                       false). Gallery picks skip the preview step.
 *         galleryMultiple  allow picking several from the gallery
 *         preview       show the capture for a retake or confirm before
 *                       handing it over (default false)
 *         maxDuration   longest video in seconds (default 60)
 *         quality       photo quality 0 to 1 (default 0.8)
 *         closeOnCapture  call onClose after onCapture (default true)
 * Access  asks for camera access and shows a prompt until it is given. The
 *         microphone is asked for when video is used; without it the
 *         recording has no sound.
 * Needs   the expo-camera config plugin in app.json (a native rebuild).
 * ─────────────────────────────────────────────────────────────
 */
import { CameraPermissionPrompt } from "@/components/ui/cameraPermissionPrompt";
import { Icon, type IconName } from "@/components/ui/icon";
import { MediaPreview } from "@/components/ui/mediaPreview";
import { Modal } from "@/components/ui/modal";
import { Text } from "@/components/ui/text";
import { toast } from "@/components/ui/toast";
import { useCameraAccess } from "@/hooks/core/useCameraAccess";
import { pickMedia } from "@/lib/media/pickMedia";
import type { MediaAsset } from "@/lib/media/types";
import { OVERLAY_COLOR, palette, useTheme } from "@/theme";
import {
  CameraView,
  useMicrophonePermissions,
  type CameraType,
} from "expo-camera";
import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type CameraMode = "photo" | "video";

export interface CameraModalProps {
  visible: boolean;
  onClose: () => void;
  onCapture: (assets: MediaAsset[]) => void;
  modes?: CameraMode[];
  facing?: CameraType;
  allowFlip?: boolean;
  gallery?: boolean;
  galleryMultiple?: boolean;
  preview?: boolean;
  maxDuration?: number;
  quality?: number;
  closeOnCapture?: boolean;
}

const SHUTTER = 78;
const SIDE = 52;
// Time for the old camera view to release the camera before a new one mounts.
const REMOUNT_DELAY = 250;

function formatTime(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

function RoundButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: SIDE,
        height: SIDE,
        borderRadius: SIDE / 2,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: OVERLAY_COLOR,
      }}
    >
      <Icon name={icon} size={26} color={palette.white} />
    </Pressable>
  );
}

function CameraScreen({
  onClose,
  onCapture,
  modes = ["photo"],
  facing: initialFacing = "back",
  allowFlip = true,
  gallery = false,
  galleryMultiple = false,
  preview = false,
  maxDuration = 60,
  quality = 0.8,
  closeOnCapture = true,
}: Omit<CameraModalProps, "visible">) {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const videoOffered = modes.includes("video");
  const access = useCameraAccess();
  const [mic, requestMic] = useMicrophonePermissions();

  const [mode, setMode] = React.useState<CameraMode>(modes[0] ?? "photo");
  const [facing, setFacing] = React.useState<CameraType>(initialFacing);
  const [micAsked, setMicAsked] = React.useState(false);
  const [ready, setReady] = React.useState(false);
  const [active, setActive] = React.useState(true);
  const [recording, setRecording] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [captured, setCaptured] = React.useState<MediaAsset | null>(null);
  const cameraRef = React.useRef<CameraView>(null);
  const mounted = React.useRef(true);
  const busy = React.useRef(false);
  const elapsedRef = React.useRef(0);
  const remountTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    mounted.current = true;
    const camera = cameraRef;
    const timer = remountTimer;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
      camera.current?.stopRecording();
    };
  }, []);

  const needsMic = mic !== null && !mic.granted && mic.canAskAgain;
  const askMicFirst =
    modes[0] === "video" && (mic === null || needsMic) && !micAsked;

  React.useEffect(() => {
    if (access.granted && askMicFirst && needsMic) {
      requestMic().finally(() => setMicAsked(true));
    }
  }, [access.granted, askMicFirst, needsMic, requestMic]);

  const deliver = (assets: MediaAsset[]) => {
    onCapture(assets);
    if (closeOnCapture) onClose();
  };

  const finish = (asset: MediaAsset) => {
    if (preview) setCaptured(asset);
    else deliver([asset]);
  };

  const takePhoto = async () => {
    if (busy.current || !ready) return;
    busy.current = true;
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality });
      if (photo && mounted.current) {
        finish({
          uri: photo.uri,
          type: "image",
          width: photo.width,
          height: photo.height,
          mimeType: photo.format === "png" ? "image/png" : "image/jpeg",
        });
      }
    } catch {
      if (mounted.current) toast.error(t("media.captureFailed"));
    } finally {
      busy.current = false;
    }
  };

  const startRecording = async () => {
    if (busy.current || !ready) return;
    busy.current = true;
    elapsedRef.current = 0;
    setElapsed(0);
    setRecording(true);
    try {
      const video = await cameraRef.current?.recordAsync({ maxDuration });
      if (video?.uri && mounted.current) {
        finish({
          uri: video.uri,
          type: "video",
          duration: elapsedRef.current || undefined,
        });
      }
    } catch {
      if (mounted.current) toast.error(t("media.captureFailed"));
    } finally {
      busy.current = false;
      if (mounted.current) setRecording(false);
    }
  };

  const onShutter = () => {
    if (mode === "photo") {
      takePhoto();
    } else if (recording) {
      cameraRef.current?.stopRecording();
    } else {
      startRecording();
    }
  };

  const openGallery = async () => {
    try {
      const assets = await pickMedia({
        type:
          videoOffered && modes.includes("photo")
            ? "all"
            : mode === "video"
              ? "video"
              : "image",
        multiple: galleryMultiple,
        quality,
        maxDuration,
      });
      if (assets.length > 0 && mounted.current) deliver(assets);
    } catch {
      if (mounted.current) toast.error(t("media.captureFailed"));
    }
  };

  const changeMode = async (next: CameraMode) => {
    if (recording || next === mode) return;
    if (next === "video" && needsMic) {
      await requestMic();
      if (!mounted.current) return;
    }
    // Every camera view unbinds the whole app's camera when it is destroyed, so
    // a new view mounted at the same moment is unbound again and stays black.
    // Unmount first and mount the new one once the old one has let go.
    setReady(false);
    setActive(false);
    setMode(next);
    remountTimer.current = setTimeout(() => {
      if (mounted.current) setActive(true);
    }, REMOUNT_DELAY);
  };

  if (access.loading || (access.granted && askMicFirst)) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  if (!access.granted) {
    return (
      <CameraPermissionPrompt
        icon="camera-outline"
        title={t("media.cameraAccessTitle")}
        message={t("media.cameraAccess")}
        canAskAgain={access.canAskAgain}
        onRequest={access.request}
        onClose={onClose}
      />
    );
  }

  if (captured) {
    return (
      <MediaPreview
        media={captured}
        onRetake={() => setCaptured(null)}
        onConfirm={() => deliver([captured])}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: palette.black }}>
      {active ? (
        <CameraView
          key={mode}
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing={facing}
          mode={mode === "photo" ? "picture" : "video"}
          mute={mode === "photo" || !mic?.granted}
          onCameraReady={() => setReady(true)}
          onMountError={() => toast.error(t("media.captureFailed"))}
          onRecordingProgress={(event) => {
            elapsedRef.current = event.duration;
            setElapsed(event.duration);
          }}
        />
      ) : null}

      <View
        pointerEvents="box-none"
        style={{
          ...StyleSheet.absoluteFill,
          paddingTop: insets.top + spacing.sm,
          paddingBottom: insets.bottom + spacing.md,
          paddingHorizontal: spacing.lg,
          justifyContent: "space-between",
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <RoundButton
            icon="close"
            label={t("common.cancel")}
            onPress={onClose}
          />
          {recording ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
                paddingHorizontal: spacing.sm,
                paddingVertical: spacing.xs,
                borderRadius: 999,
                backgroundColor: OVERLAY_COLOR,
              }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: palette.error,
                }}
              />
              <Text medium style={{ color: palette.white }}>
                {formatTime(elapsed)}
              </Text>
            </View>
          ) : null}
          <View style={{ width: SIDE }} />
        </View>

        <View style={{ gap: spacing.md }}>
          {modes.length > 1 ? (
            <View
              style={{
                flexDirection: "row",
                justifyContent: "center",
                gap: spacing.lg,
              }}
            >
              {modes.map((m) => (
                <Pressable
                  key={m}
                  onPress={() => changeMode(m)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: m === mode }}
                >
                  <Text
                    semibold
                    style={{
                      color:
                        m === mode ? palette.white : "rgba(255,255,255,0.6)",
                    }}
                  >
                    {m === "photo" ? t("media.photo") : t("media.video")}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            {gallery && !recording ? (
              <RoundButton
                icon="images-outline"
                label={t("media.gallery")}
                onPress={openGallery}
              />
            ) : (
              <View style={{ width: SIDE }} />
            )}

            <Pressable
              onPress={onShutter}
              disabled={!ready}
              accessibilityRole="button"
              accessibilityLabel={
                mode === "photo"
                  ? t("media.takePhoto")
                  : recording
                    ? t("media.stopRecording")
                    : t("media.startRecording")
              }
              style={{
                width: SHUTTER,
                height: SHUTTER,
                borderRadius: SHUTTER / 2,
                borderWidth: 4,
                borderColor: palette.white,
                alignItems: "center",
                justifyContent: "center",
                opacity: ready ? 1 : 0.4,
              }}
            >
              {mode === "video" && recording ? (
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 6,
                    backgroundColor: palette.error,
                  }}
                />
              ) : (
                <View
                  style={{
                    width: SHUTTER - 18,
                    height: SHUTTER - 18,
                    borderRadius: (SHUTTER - 18) / 2,
                    backgroundColor:
                      mode === "video" ? palette.error : palette.white,
                  }}
                />
              )}
            </Pressable>

            {allowFlip && !recording ? (
              <RoundButton
                icon="camera-reverse-outline"
                label={t("media.switchCamera")}
                onPress={() =>
                  setFacing((f) => (f === "back" ? "front" : "back"))
                }
              />
            ) : (
              <View style={{ width: SIDE }} />
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

export function CameraModal({ visible, onClose, ...rest }: CameraModalProps) {
  return (
    <Modal
      visible={visible}
      onClose={onClose}
      variant="fullscreen"
      showHeader={false}
      contentPadding={0}
      style={{
        backgroundColor: palette.black,
        paddingTop: 0,
        paddingBottom: 0,
      }}
    >
      <CameraScreen onClose={onClose} {...rest} />
    </Modal>
  );
}
