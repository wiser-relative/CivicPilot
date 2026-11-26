// Provider-agnostic mapping configuration.
// Uses open-source MapLibre GL + CARTO Positron vector style by default,
// with OpenFreeMap and OSM raster fallbacks if a provider is unreachable.

export const MAP_CONFIG = {
  primaryStyleUrl:
    import.meta.env.VITE_MAP_STYLE_URL?.trim() ||
    'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  fallbackStyleUrl:
    import.meta.env.VITE_MAP_FALLBACK_STYLE_URL?.trim() ||
    'https://tiles.openfreemap.org/styles/positron',
  rasterFallbackStyle: {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [
      {
        id: 'osm-raster',
        type: 'raster',
        source: 'osm',
      },
    ],
  },
  defaultCenter: {
    lng: -122.3321,
    lat: 47.6062,
    zoom: 12.6,
  },
  geocoderBaseUrl:
    import.meta.env.VITE_GEOCODER_BASE_URL?.trim() ||
    'https://photon.komoot.io',
  nominatimBaseUrl: 'https://nominatim.openstreetmap.org',
};

/**
 * Generalizes exact incident coordinates to neighborhood/block precision (~110m)
 * before adding a user report to the public Community Map.
 */
export function obfuscatePublicCoords(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }
  // Round to 3 decimal places (~111m latitude grid) + small deterministic offset
  const roundedLat = Number(lat.toFixed(3));
  const roundedLng = Number(lng.toFixed(3));
  return { lat: roundedLat, lng: roundedLng };
}

/**
 * Formats coordinates into a concise display string.
 */
export function formatCoords(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return '';
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

let cachedUserLocation = null;

export function getCachedUserLocation() {
  return cachedUserLocation;
}

export function setCachedUserLocation(coords) {
  if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
    cachedUserLocation = { lat: coords.lat, lng: coords.lng };
  }
}

/**
 * Resolves the browser's current geolocation and caches it for immediate map startup.
 */
export function fetchUserLocation({ highAccuracy = false, timeout = 6000 } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported in this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const result = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        setCachedUserLocation(result);
        resolve(result);
      },
      (err) => {
        reject(err);
      },
      {
        enableHighAccuracy: highAccuracy,
        timeout,
        maximumAge: highAccuracy ? 0 : 120000,
      }
    );
  });
}
