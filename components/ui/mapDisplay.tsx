/**
 * components/ui/mapDisplay.tsx
 * ─────────────────────────────────────────────────────────────
 * A map with an optional pin. It is a Leaflet page in a WebView, so it needs
 * the network and has no API key. By default the map is still and lets touches
 * pass to the screen behind it, so it can sit inside a ScrollView.
 *
 *   <MapDisplay pin={{ lat: 48.8584, lng: 2.2945 }} />
 *   <MapDisplay pin={place} height={240} interactive />
 *   <MapDisplay pin={pin} editable onPinChange={setPin} height="fill" ref={map} />
 *
 * Props   pin          { lat, lng } or null (no pin)
 *         center       where the map opens. Default: the pin, then
 *                      MAP_CONFIG.center
 *         zoom         starting zoom (default: MAP_CONFIG.pointZoom with a
 *                      point, MAP_CONFIG.worldZoom without)
 *         height       pixels, or "fill" to take the space of the parent
 *                      (default 200)
 *         interactive  the user can drag and zoom (default false)
 *         editable     a tap or a drag moves the pin, and onPinChange gets
 *                      the new point (default false; implies interactive)
 *         onPinChange  called with { lat, lng }. Update `pin` with it.
 *         pinColor     default theme.primary
 *         style        extra style for the frame
 * Ref     flyTo(lat, lng) puts the pin there and moves the camera to it.
 * Moves   changing `pin` moves the pin. On a map that is not editable the
 *         camera follows. The starting center and zoom are read once.
 * Errors  if Leaflet cannot load (offline), a message with a retry button
 *         shows instead. On the web it shows a notice: the map needs a
 *         WebView.
 * Config  tile server, attribution and zooms are in
 *         lib/constants/mapConfig.ts. The page is built in lib/map/mapHtml.ts.
 * Native  needs react-native-webview (a native build).
 * ─────────────────────────────────────────────────────────────
 */
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { MAP_CONFIG } from "@/lib/constants/mapConfig";
import {
  buildMapHtml,
  parseMapMessage,
  type MapPoint,
} from "@/lib/map/mapHtml";
import { CONTROL_BORDER, useTheme } from "@/theme";
import React from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { ShouldStartLoadRequest } from "react-native-webview/lib/WebViewTypes";

export interface MapDisplayHandle {
  flyTo: (lat: number, lng: number) => void;
}

export interface MapDisplayProps {
  pin?: MapPoint | null;
  center?: MapPoint;
  zoom?: number;
  height?: number | "fill";
  interactive?: boolean;
  editable?: boolean;
  onPinChange?: (point: MapPoint) => void;
  pinColor?: string;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_HEIGHT = 200;

export const MapDisplay = React.forwardRef<MapDisplayHandle, MapDisplayProps>(
  function MapDisplay(
    {
      pin = null,
      center,
      zoom,
      height = DEFAULT_HEIGHT,
      interactive = false,
      editable = false,
      onPinChange,
      pinColor,
      style,
    },
    ref,
  ) {
    const { theme, radius, spacing } = useTheme();
    const { t } = useTranslation();
    const webView = React.useRef<React.ComponentRef<typeof WebView>>(null);
    const ready = React.useRef(false);
    const pendingFly = React.useRef<MapPoint | null>(null);
    const [attempt, setAttempt] = React.useState(0);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);

    const live = interactive || editable;
    const color = pinColor ?? theme.primary;
    const background = theme.backgroundSecondary;

    const [initial] = React.useState(() => {
      const start = center ?? pin ?? MAP_CONFIG.center;
      const hasPoint = !!(center ?? pin);
      return {
        center: start,
        pin,
        zoom: zoom ?? (hasPoint ? MAP_CONFIG.pointZoom : MAP_CONFIG.worldZoom),
      };
    });

    const html = React.useMemo(
      () =>
        buildMapHtml({
          center: initial.center,
          zoom: initial.zoom,
          pin: initial.pin,
          pinColor: color,
          background,
          interactive: live,
          editable,
        }),
      [initial, color, background, live, editable],
    );

    const run = React.useCallback((script: string) => {
      if (ready.current) webView.current?.injectJavaScript(`${script} true;`);
    }, []);

    const flyTo = React.useCallback(
      (lat: number, lng: number) => {
        if (ready.current) run(`window.flyTo(${lat}, ${lng});`);
        else pendingFly.current = { lat, lng };
      },
      [run],
    );

    React.useImperativeHandle(ref, () => ({ flyTo }), [flyTo]);

    const pinLat = pin?.lat;
    const pinLng = pin?.lng;
    React.useEffect(() => {
      if (pinLat === undefined || pinLng === undefined) return;
      run(
        editable
          ? `window.setPin(${pinLat}, ${pinLng});`
          : `window.flyTo(${pinLat}, ${pinLng});`,
      );
    }, [pinLat, pinLng, editable, run]);

    const onMessage = (event: WebViewMessageEvent) => {
      const message = parseMapMessage(event.nativeEvent.data);
      if (!message) return;
      if (message.type === "pin") {
        onPinChange?.({ lat: message.lat, lng: message.lng });
      } else if (message.type === "error") {
        ready.current = false;
        setLoading(false);
        setFailed(true);
      } else {
        ready.current = true;
        setLoading(false);
        if (pinLat !== undefined && pinLng !== undefined) {
          run(`window.setPin(${pinLat}, ${pinLng});`);
        }
        const fly = pendingFly.current;
        pendingFly.current = null;
        if (fly) run(`window.flyTo(${fly.lat}, ${fly.lng});`);
      }
    };

    // The only navigation the page makes is a tap on a link of the
    // attribution. It opens in the browser, never inside the map.
    const onShouldStart = (request: ShouldStartLoadRequest) => {
      if (request.isTopFrame === false) return true;
      if (
        request.url === "about:blank" ||
        request.url.startsWith(MAP_CONFIG.baseUrl)
      ) {
        return true;
      }
      if (/^https?:\/\//.test(request.url)) {
        Linking.openURL(request.url).catch(() => undefined);
      }
      return false;
    };

    const retry = () => {
      ready.current = false;
      setFailed(false);
      setLoading(true);
      setAttempt((value) => value + 1);
    };

    const frame: ViewStyle = {
      height: height === "fill" ? undefined : height,
      flex: height === "fill" ? 1 : undefined,
      overflow: "hidden",
      borderRadius: radius.md,
      borderWidth: CONTROL_BORDER,
      borderColor: theme.border,
      backgroundColor: background,
    };

    if (Platform.OS === "web") {
      return (
        <View
          style={[
            frame,
            { alignItems: "center", justifyContent: "center" },
            style,
          ]}
        >
          <Text
            size="sm"
            dim
            style={{ textAlign: "center", padding: spacing.md }}
          >
            {t("map.webUnavailable")}
          </Text>
        </View>
      );
    }

    return (
      <View style={[frame, style]}>
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents={live ? "auto" : "none"}
        >
          <WebView
            key={attempt}
            ref={webView}
            source={{ html, baseUrl: MAP_CONFIG.baseUrl }}
            style={{ flex: 1, backgroundColor: "transparent" }}
            onMessage={onMessage}
            onShouldStartLoadWithRequest={onShouldStart}
            scrollEnabled={false}
            bounces={false}
            overScrollMode="never"
            nestedScrollEnabled={live}
            setSupportMultipleWindows={false}
            mixedContentMode="never"
            allowsLinkPreview={false}
          />
        </View>

        {loading ? (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.center]}
          >
            <ActivityIndicator color={theme.primary} />
          </View>
        ) : null}

        {failed ? (
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.center,
              {
                backgroundColor: background,
                padding: spacing.md,
                gap: spacing.sm,
              },
            ]}
          >
            <Text size="sm" dim style={{ textAlign: "center" }}>
              {t("map.loadFailed")}
            </Text>
            <Button
              title={t("common.retry")}
              size="sm"
              variant="outline"
              onPress={retry}
            />
          </View>
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
});
