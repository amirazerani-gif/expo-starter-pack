/**
 * lib/constants/mapConfig.ts
 * ─────────────────────────────────────────────────────────────
 * The one file to edit to change the maps (MapDisplay and MapPickerModal).
 * The maps are Leaflet in a WebView, so they need the network: Leaflet and
 * the map tiles are loaded from the addresses below.
 *
 *   MAP_CONFIG.tileUrl       the tile server. {z}/{x}/{y} are filled in.
 *   MAP_CONFIG.attribution   shown on the map; your tile provider requires it
 *   MAP_CONFIG.maxZoom       the closest zoom the tile server serves
 *   MAP_CONFIG.baseUrl       the address the map page claims to be on; tile
 *                            servers see it as the Referer
 *   MAP_CONFIG.center        where the map looks when there is no point
 *   MAP_CONFIG.worldZoom     zoom for that view
 *   MAP_CONFIG.pointZoom     zoom when the map opens on a point
 *   MAP_CONFIG.flyZoom       zoom after "locate me" or a search
 *   MAP_CONFIG.leaflet       the pinned Leaflet files and their integrity
 *                            hashes. Change the version, the addresses and
 *                            the hashes together.
 *
 * The default tile server is the public OpenStreetMap one. Its usage policy
 * (operations.osmfoundation.org/policies/tiles) allows light use only and
 * wants a Referer that identifies your app: set `baseUrl` to your website. For
 * an app with real traffic use a tile provider (MapTiler, Stadia Maps,
 * Mapbox, your own server) and put its URL and attribution here.
 * ─────────────────────────────────────────────────────────────
 */
export const MAP_CONFIG = {
  tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
  baseUrl: "https://localhost",
  center: { lat: 20, lng: 0 },
  worldZoom: 2,
  pointZoom: 13,
  flyZoom: 15,
  leaflet: {
    version: "1.9.4",
    cssUrl: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
    cssIntegrity: "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=",
    jsUrl: "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
    jsIntegrity: "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=",
  },
} as const;
