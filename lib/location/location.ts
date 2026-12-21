/**
 * lib/location/location.ts
 * ─────────────────────────────────────────────────────────────
 * Three functions around expo-location, for the map picker and for any screen
 * that needs where the user is or what an address is. They never throw: an
 * unavailable answer is null.
 *
 *   const here = await getCurrentCoords();        // { lat, lng } | null
 *   const found = await searchPlace("Eiffel Tower, Paris");
 *   const address = await getAddress(48.85, 2.29); // "Champ de Mars, Paris"
 *
 * getCurrentCoords   asks for location access while the app is open and
 *                    reads the position. null when access is denied or the
 *                    position cannot be read.
 * searchPlace        the first match for a place name or address, or null.
 * getAddress         a short address for a point (street, area, city), or
 *                    null when the system has none. Plus Codes are dropped.
 * Native   needs expo-location and its config plugin in app.json (a native
 *          build). On Android the geocoder comes from Google Play services.
 * ─────────────────────────────────────────────────────────────
 */
import * as Location from "expo-location";

export interface Coords {
  lat: number;
  lng: number;
}

export async function getCurrentCoords(): Promise<Coords | null> {
  try {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return null;
    const { coords } = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return { lat: coords.latitude, lng: coords.longitude };
  } catch {
    return null;
  }
}

export async function searchPlace(query: string): Promise<Coords | null> {
  const text = query.trim();
  if (!text) return null;
  try {
    const [match] = await Location.geocodeAsync(text);
    return match ? { lat: match.latitude, lng: match.longitude } : null;
  } catch {
    return null;
  }
}

const PLUS_CODE = /^[A-Z0-9]{4,}\+/;

export async function getAddress(
  lat: number,
  lng: number,
): Promise<string | null> {
  try {
    const [place] = await Location.reverseGeocodeAsync({
      latitude: lat,
      longitude: lng,
    });
    if (!place) return null;

    const parts = (place.formattedAddress ?? "")
      .split(/\s+-\s+|,\s*/)
      .map((part) => part.trim())
      .filter((part) => part && !PLUS_CODE.test(part))
      .slice(0, 3);
    if (parts.length > 0) return parts.join(", ");

    const fallback = [place.district, place.city, place.region].filter(
      (part): part is string => !!part,
    );
    return fallback.length > 0 ? fallback.join(", ") : null;
  } catch {
    return null;
  }
}
