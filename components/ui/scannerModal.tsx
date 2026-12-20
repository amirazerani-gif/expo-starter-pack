/**
 * components/ui/scannerModal.tsx
 * ─────────────────────────────────────────────────────────────
 * A full-screen scanner for QR codes or barcodes. It does one thing: it hands
 * whatever it reads to the parent. What happens next is up to you.
 *
 *   <ScannerModal
 *     visible={open}
 *     onClose={() => setOpen(false)}
 *     onScan={({ data }) => lookUp(data)}
 *   />
 *   <ScannerModal variant="barcode" ... />
 *
 * Props   visible, onClose
 *         onScan        receives { data, type } for each read, after the
 *                       frame turns green and the picture holds for a moment
 *         variant       qr (default, square frame) | barcode (wide frame)
 *         barcodeTypes  override the formats read. Defaults: qr reads QR;
 *                       barcode reads EAN-13/8, UPC-A/E, Code 128/39/93,
 *                       ITF-14 and Codabar
 *         closeOnScan   call onClose after onScan (default true). When false
 *                       the scanner stays open and can read again
 *         title         header text (default from variant)
 *         hint          line under the frame (default from variant)
 * Frame   a guide only; anything the camera sees can be read.
 * Access  asks for camera access and shows a prompt until it is given.
 * Needs   the expo-camera config plugin in app.json (a native rebuild).
 * ─────────────────────────────────────────────────────────────
 */
import { CameraPermissionPrompt } from "@/components/ui/cameraPermissionPrompt";
import { Modal } from "@/components/ui/modal";
import { Text } from "@/components/ui/text";
import { useCameraAccess } from "@/hooks/core/useCameraAccess";
import { OVERLAY_COLOR, palette, useTheme } from "@/theme";
import {
  CameraView,
  type BarcodeScanningResult,
  type BarcodeType,
} from "expo-camera";
import React from "react";
import { useTranslation } from "react-i18next";
import { Animated, Easing, StyleSheet, View } from "react-native";

export type ScannerVariant = "qr" | "barcode";

export interface ScanResult {
  data: string;
  type: string;
}

export interface ScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScan: (result: ScanResult) => void;
  variant?: ScannerVariant;
  barcodeTypes?: BarcodeType[];
  closeOnScan?: boolean;
  title?: string;
  hint?: string;
}

const COOLDOWN_MS = 1500;
const FOUND_MS = 900;
const BRACKET = 28;
const BRACKET_WIDTH = 4;

const DEFAULT_TYPES: Record<ScannerVariant, BarcodeType[]> = {
  qr: ["qr"],
  barcode: [
    "ean13",
    "ean8",
    "upc_a",
    "upc_e",
    "code128",
    "code39",
    "code93",
    "itf14",
    "codabar",
  ],
};

function Corner({
  top,
  start,
  color,
}: {
  top: boolean;
  start: boolean;
  color: string;
}) {
  return (
    <View
      style={{
        position: "absolute",
        width: BRACKET,
        height: BRACKET,
        top: top ? 0 : undefined,
        bottom: top ? undefined : 0,
        start: start ? 0 : undefined,
        end: start ? undefined : 0,
        borderColor: color,
        borderTopWidth: top ? BRACKET_WIDTH : 0,
        borderBottomWidth: top ? 0 : BRACKET_WIDTH,
        borderStartWidth: start ? BRACKET_WIDTH : 0,
        borderEndWidth: start ? 0 : BRACKET_WIDTH,
      }}
    />
  );
}

function ScannerScreen({
  onClose,
  onScan,
  variant = "qr",
  barcodeTypes,
  closeOnScan = true,
  hint,
}: Omit<ScannerModalProps, "visible" | "title">) {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const access = useCameraAccess();
  const [box, setBox] = React.useState({ width: 0, height: 0 });
  const [line] = React.useState(() => new Animated.Value(0));
  const lastScan = React.useRef(0);
  const [found, setFound] = React.useState(false);
  const cameraRef = React.useRef<CameraView>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const frame =
    variant === "qr"
      ? (() => {
          const side = Math.round(Math.min(box.width, box.height) * 0.65);
          return { width: side, height: side };
        })()
      : {
          width: Math.round(box.width * 0.85),
          height: Math.round(box.width * 0.4),
        };

  React.useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(line, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(line, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [line]);

  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const handleScan = (result: BarcodeScanningResult) => {
    const now = Date.now();
    if (found || !result.data || now - lastScan.current < COOLDOWN_MS) return;
    lastScan.current = now;
    setFound(true);
    cameraRef.current?.pausePreview();
    timer.current = setTimeout(() => {
      onScan({ data: result.data, type: result.type });
      if (closeOnScan) {
        onClose();
      } else {
        cameraRef.current?.resumePreview();
        setFound(false);
      }
    }, FOUND_MS);
  };

  const bracketColor = found ? palette.success : palette.white;

  if (access.loading) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  if (!access.granted) {
    return (
      <CameraPermissionPrompt
        icon="scan-outline"
        title={t("media.cameraAccessTitle")}
        message={t("media.cameraAccessScan")}
        canAskAgain={access.canAskAgain}
        onRequest={access.request}
        onClose={onClose}
      />
    );
  }

  const sideWidth = (box.width - frame.width) / 2;
  const topHeight = (box.height - frame.height) / 2;
  const measured = box.width > 0;

  return (
    <View
      style={{ flex: 1, backgroundColor: palette.black }}
      onLayout={(event) => setBox(event.nativeEvent.layout)}
    >
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={handleScan}
        barcodeScannerSettings={{
          barcodeTypes: barcodeTypes ?? DEFAULT_TYPES[variant],
        }}
      />

      {measured ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View
            style={{
              position: "absolute",
              top: 0,
              start: 0,
              end: 0,
              height: topHeight,
              backgroundColor: OVERLAY_COLOR,
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: 0,
              start: 0,
              end: 0,
              height: topHeight,
              backgroundColor: OVERLAY_COLOR,
            }}
          />
          <View
            style={{
              position: "absolute",
              top: topHeight,
              start: 0,
              width: sideWidth,
              height: frame.height,
              backgroundColor: OVERLAY_COLOR,
            }}
          />
          <View
            style={{
              position: "absolute",
              top: topHeight,
              end: 0,
              width: sideWidth,
              height: frame.height,
              backgroundColor: OVERLAY_COLOR,
            }}
          />

          <View
            style={{
              position: "absolute",
              top: topHeight,
              start: sideWidth,
              width: frame.width,
              height: frame.height,
            }}
          >
            <Corner top start color={bracketColor} />
            <Corner top start={false} color={bracketColor} />
            <Corner top={false} start color={bracketColor} />
            <Corner top={false} start={false} color={bracketColor} />
            {found ? null : (
              <Animated.View
                style={
                  variant === "qr"
                    ? {
                        position: "absolute",
                        left: spacing.sm,
                        right: spacing.sm,
                        height: 2,
                        backgroundColor: theme.primary,
                        transform: [
                          {
                            translateY: line.interpolate({
                              inputRange: [0, 1],
                              outputRange: [
                                spacing.sm,
                                frame.height - spacing.sm,
                              ],
                            }),
                          },
                        ],
                      }
                    : {
                        position: "absolute",
                        top: spacing.sm,
                        bottom: spacing.sm,
                        width: 2,
                        backgroundColor: theme.primary,
                        transform: [
                          {
                            translateX: line.interpolate({
                              inputRange: [0, 1],
                              outputRange: [
                                spacing.sm,
                                frame.width - spacing.sm,
                              ],
                            }),
                          },
                        ],
                      }
                }
              />
            )}
          </View>

          <View
            style={{
              position: "absolute",
              top: topHeight + frame.height + spacing.md,
              start: spacing.lg,
              end: spacing.lg,
            }}
          >
            <Text style={{ color: palette.white, textAlign: "center" }}>
              {hint ??
                (variant === "qr"
                  ? t("media.pointAtQr")
                  : t("media.pointAtBarcode"))}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function ScannerModal({
  visible,
  onClose,
  title,
  variant = "qr",
  ...rest
}: ScannerModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      visible={visible}
      onClose={onClose}
      variant="fullscreen"
      title={
        title ?? (variant === "qr" ? t("media.scanQr") : t("media.scanBarcode"))
      }
      contentPadding={0}
    >
      <ScannerScreen onClose={onClose} variant={variant} {...rest} />
    </Modal>
  );
}
