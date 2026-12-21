/**
 * lib/map/mapHtml.ts
 * ─────────────────────────────────────────────────────────────
 * Builds the HTML page of the maps: Leaflet, a tile layer and one pin. It is
 * the page MapDisplay loads in its WebView. Settings are in
 * lib/constants/mapConfig.ts.
 *
 *   const html = buildMapHtml({ center, zoom, pin, pinColor, background,
 *                               interactive: true, editable: true });
 *
 * Options  center      { lat, lng } the map opens on
 *          zoom        starting zoom
 *          pin         { lat, lng } or null for no pin yet
 *          pinColor    fill of the pin (any CSS color)
 *          background  color behind the tiles while they load
 *          interactive the map can be dragged and zoomed. Off: a still map
 *                      that lets touches pass to the screen behind it
 *          editable    a tap or a drag moves the pin (needs interactive)
 * Messages the page sends with ReactNativeWebView.postMessage, as JSON:
 *          { type: "ready" }                      Leaflet and the map loaded
 *          { type: "error" }                      Leaflet could not load
 *          { type: "pin", lat, lng }              the user moved the pin
 * Commands run them with injectJavaScript:
 *          window.setPin(lat, lng)                move the pin, no camera move
 *          window.flyTo(lat, lng)                 move the pin and fly there
 * ─────────────────────────────────────────────────────────────
 */
import { MAP_CONFIG } from "@/lib/constants/mapConfig";

export interface MapPoint {
  lat: number;
  lng: number;
}

export interface MapHtmlOptions {
  center: MapPoint;
  zoom: number;
  pin: MapPoint | null;
  pinColor: string;
  background: string;
  interactive: boolean;
  editable: boolean;
}

export type MapMessage =
  | { type: "ready" }
  | { type: "error" }
  | { type: "pin"; lat: number; lng: number };

/** A value as a JavaScript literal that is safe inside a script tag. */
function literal(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** A value for a double-quoted HTML attribute. */
function attribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

/** Reads a message from the page. Returns null for anything else. */
export function parseMapMessage(data: string): MapMessage | null {
  try {
    const message = JSON.parse(data) as Partial<MapMessage> & {
      lat?: unknown;
      lng?: unknown;
    };
    if (message.type === "ready" || message.type === "error") {
      return { type: message.type };
    }
    if (
      message.type === "pin" &&
      typeof message.lat === "number" &&
      typeof message.lng === "number" &&
      Number.isFinite(message.lat) &&
      Number.isFinite(message.lng)
    ) {
      return { type: "pin", lat: message.lat, lng: message.lng };
    }
  } catch {
    return null;
  }
  return null;
}

export function buildMapHtml({
  center,
  zoom,
  pin,
  pinColor,
  background,
  interactive,
  editable,
}: MapHtmlOptions): string {
  const { leaflet } = MAP_CONFIG;
  const settings = literal({
    center: [center.lat, center.lng],
    zoom,
    pin: pin ? [pin.lat, pin.lng] : null,
    pinColor,
    interactive,
    editable: interactive && editable,
    tileUrl: MAP_CONFIG.tileUrl,
    attribution: MAP_CONFIG.attribution,
    maxZoom: MAP_CONFIG.maxZoom,
    flyZoom: MAP_CONFIG.flyZoom,
  });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="${attribute(leaflet.cssUrl)}" integrity="${attribute(leaflet.cssIntegrity)}" crossorigin="" />
<script src="${attribute(leaflet.jsUrl)}" integrity="${attribute(leaflet.jsIntegrity)}" crossorigin=""></script>
<style>
  html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: ${attribute(background)}; }
  .leaflet-container { background: ${attribute(background)}; font-family: sans-serif; }
  .pin { background: none; border: none; }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function () {
  function send(message) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify(message));
    }
  }
  if (!window.L) { send({ type: 'error' }); return; }

  var s = ${settings};
  var map = L.map('map', {
    center: s.center,
    zoom: s.zoom,
    maxZoom: s.maxZoom,
    zoomControl: s.interactive,
    dragging: s.interactive,
    touchZoom: s.interactive,
    doubleClickZoom: s.interactive,
    scrollWheelZoom: s.interactive,
    boxZoom: s.interactive,
    keyboard: s.interactive,
    tap: s.interactive
  });
  L.tileLayer(s.tileUrl, { maxZoom: s.maxZoom, attribution: s.attribution }).addTo(map);

  var icon = L.divIcon({
    className: 'pin',
    html: '<svg width="32" height="42" viewBox="0 0 32 42" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M16 0C7.2 0 0 7.2 0 16c0 12 16 26 16 26s16-14 16-26C32 7.2 24.8 0 16 0z" fill="' + s.pinColor + '"/>' +
      '<circle cx="16" cy="16" r="6" fill="#fff"/></svg>',
    iconSize: [32, 42],
    iconAnchor: [16, 42]
  });

  var marker = null;
  function setPin(lat, lng) {
    if (marker) { marker.setLatLng([lat, lng]); return; }
    marker = L.marker([lat, lng], { icon: icon, draggable: s.editable, interactive: s.editable }).addTo(map);
    marker.on('dragend', function () {
      var p = marker.getLatLng();
      send({ type: 'pin', lat: p.lat, lng: p.lng });
    });
  }
  function userPin(lat, lng) {
    setPin(lat, lng);
    send({ type: 'pin', lat: lat, lng: lng });
  }

  if (s.pin) setPin(s.pin[0], s.pin[1]);
  if (s.editable) map.on('click', function (e) { userPin(e.latlng.lat, e.latlng.lng); });

  window.setPin = setPin;
  window.flyTo = function (lat, lng) {
    setPin(lat, lng);
    map.flyTo([lat, lng], Math.max(map.getZoom(), s.flyZoom), { animate: true, duration: 0.8 });
  };

  setTimeout(function () { map.invalidateSize(); }, 150);
  send({ type: 'ready' });
})();
</script>
</body>
</html>`;
}
