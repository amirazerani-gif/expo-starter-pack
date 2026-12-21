/**
 * components/ui/mapPickerModal.tsx
 * ─────────────────────────────────────────────────────────────
 * A full-screen map where the user places a pin and confirms it. The pin
 * moves with a tap or a drag. A "locate me" button and a search box can be
 * switched on, and the confirmed point can come with a street address.
 * Nothing is saved or sent here; the point is handed to the parent.
 *
 *   <MapPickerModal
 *     visible={open}
 *     onClose={() => setOpen(false)}
 *     onConfirm={(place) => setPlace(place)}      // { lat, lng, address? }
 *   />
 *   <MapPickerModal locate search address initial={place} ... />
 *
 * Props   visible, onClose
 *         onConfirm   receives { lat, lng, address? }. The modal closes
 *                     after it.
 *         initial     { lat, lng }: the pin starts here and the map opens on
 *                     it. Without it the map opens on MAP_CONFIG.center and
 *                     the confirm button waits for a first pin.
 *         locate      a round "locate me" button that puts the pin on the
 *                     user's position (default false)
 *         search      a search box for a place name or an address (default
 *                     false)
 *         address     look up a street address for the pin and pass it as
 *                     `address` (default false). It is undefined when the
 *                     system has none.
 *         title       header text (default "Pick a location")
 *         pinColor    default theme.primary
 * State   resets every time the modal opens.
 * Needs   react-native-webview for the map. `locate`, `search` and `address`
 *         use expo-location (lib/location/location.ts), its config plugin in
 *         app.json and a native build. The map is MapDisplay: its tile
 *         server and zooms are in lib/constants/mapConfig.ts.
 * ─────────────────────────────────────────────────────────────
 */
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { MapDisplay, type MapDisplayHandle } from "@/components/ui/mapDisplay";
import { Modal } from "@/components/ui/modal";
import { Text } from "@/components/ui/text";
import { toast } from "@/components/ui/toast";
import {
  getAddress,
  getCurrentCoords,
  searchPlace,
} from "@/lib/location/location";
import type { MapPoint } from "@/lib/map/mapHtml";
import { CONTROL_BORDER, useTheme } from "@/theme";
import React from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Keyboard, Pressable, View } from "react-native";

export interface PickedLocation extends MapPoint {
  address?: string;
}

export interface MapPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (location: PickedLocation) => void;
  initial?: MapPoint | null;
  locate?: boolean;
  search?: boolean;
  address?: boolean;
  title?: string;
  pinColor?: string;
}

const LOCATE_SIZE = 48;

function MapPickerScreen({
  onClose,
  onConfirm,
  initial = null,
  locate = false,
  search = false,
  address: withAddress = false,
  pinColor,
}: Omit<MapPickerModalProps, "visible" | "title">) {
  const { theme, spacing } = useTheme();
  const { t } = useTranslation();
  const map = React.useRef<MapDisplayHandle>(null);
  const alive = React.useRef(true);
  const job = React.useRef(0);
  const lookup = React.useRef<Promise<string | null> | null>(null);

  const [start] = React.useState(initial);
  const [pin, setPin] = React.useState<MapPoint | null>(start);
  const [address, setAddress] = React.useState<string | null>(null);
  const [resolving, setResolving] = React.useState(withAddress && !!start);
  const [query, setQuery] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);

  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const resolve = React.useCallback((point: MapPoint) => {
    const id = ++job.current;
    const request = getAddress(point.lat, point.lng);
    lookup.current = request;
    request.then((text) => {
      if (!alive.current || job.current !== id) return;
      setAddress(text);
      setResolving(false);
    });
  }, []);

  React.useEffect(() => {
    if (withAddress && start) resolve(start);
  }, [withAddress, start, resolve]);

  const place = (point: MapPoint) => {
    setPin(point);
    if (!withAddress) return;
    setAddress(null);
    setResolving(true);
    resolve(point);
  };

  const flyToPlace = (point: MapPoint) => {
    place(point);
    map.current?.flyTo(point.lat, point.lng);
  };

  const locateMe = async () => {
    if (locating) return;
    setLocating(true);
    const here = await getCurrentCoords();
    if (!alive.current) return;
    setLocating(false);
    if (here) flyToPlace(here);
    else toast.error(t("map.locationFailed"));
  };

  const runSearch = async () => {
    if (searching || !query.trim()) return;
    Keyboard.dismiss();
    setSearching(true);
    const found = await searchPlace(query);
    if (!alive.current) return;
    setSearching(false);
    if (found) flyToPlace(found);
    else toast.error(t("map.noResults"));
  };

  const confirm = async () => {
    if (!pin || confirming) return;
    let text: string | null = address;
    if (withAddress && resolving) {
      setConfirming(true);
      text = (await lookup.current) ?? null;
      if (!alive.current) return;
    }
    onConfirm({ lat: pin.lat, lng: pin.lng, address: text ?? undefined });
    onClose();
  };

  const summary = !pin
    ? t("map.tapHint")
    : withAddress && resolving
      ? t("map.findingAddress")
      : (address ?? `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}`);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        <MapDisplay
          ref={map}
          pin={pin}
          center={start ?? undefined}
          editable
          onPinChange={place}
          pinColor={pinColor}
          height="fill"
          style={{ borderRadius: 0, borderWidth: 0 }}
        />
        {locate ? (
          <Pressable
            onPress={locateMe}
            accessibilityRole="button"
            accessibilityLabel={t("map.locateMe")}
            accessibilityState={{ busy: locating }}
            style={{
              position: "absolute",
              end: spacing.md,
              bottom: spacing.md,
              width: LOCATE_SIZE,
              height: LOCATE_SIZE,
              borderRadius: LOCATE_SIZE / 2,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.surface,
              borderWidth: CONTROL_BORDER,
              borderColor: theme.border,
            }}
          >
            {locating ? (
              <ActivityIndicator color={theme.primary} />
            ) : (
              <Icon name="locate" size={24} color={theme.primary} />
            )}
          </Pressable>
        ) : null}
      </View>

      <View
        style={{
          padding: spacing.md,
          gap: spacing.sm,
          backgroundColor: theme.surface,
          borderTopWidth: CONTROL_BORDER,
          borderTopColor: theme.border,
        }}
      >
        {search ? (
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder={t("map.searchPlaceholder")}
            returnKeyType="search"
            onSubmitEditing={runSearch}
            editable={!searching}
            rightIcon="search"
            onRightIconPress={runSearch}
            accessibilityLabel={t("map.search")}
          />
        ) : null}
        <Text size="sm" dim numberOfLines={2}>
          {summary}
        </Text>
        <Button
          title={t("map.confirm")}
          onPress={confirm}
          disabled={!pin}
          loading={confirming}
        />
      </View>
    </View>
  );
}

export function MapPickerModal({
  visible,
  onClose,
  title,
  ...rest
}: MapPickerModalProps) {
  const { t } = useTranslation();
  return (
    <Modal
      visible={visible}
      onClose={onClose}
      variant="fullscreen"
      title={title ?? t("map.pickLocation")}
      contentPadding={0}
    >
      <MapPickerScreen onClose={onClose} {...rest} />
    </Modal>
  );
}
