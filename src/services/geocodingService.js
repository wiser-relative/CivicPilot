import { MAP_CONFIG, formatCoords } from './mapConfig';

function buildPhotonLabel(props = {}) {
  const streetLine = [props.housenumber, props.street].filter(Boolean).join(' ');
  const primary = props.name && props.name !== props.street
    ? props.name
    : streetLine || props.district || props.locality || props.city;
  const locality = [
    streetLine && props.name && props.name !== props.street ? streetLine : null,
    props.district || props.suburb,
    props.city || props.town || props.village,
    props.state,
  ]
    .filter(Boolean)
    .filter((item, idx, arr) => arr.indexOf(item) === idx)
    .join(', ');

  return {
    primary: primary || 'Selected location',
    full: [primary, locality].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', '),
    city: props.city || props.town || props.village || props.county || '',
  };
}

function buildNominatimLabel(data = {}) {
  const addr = data.address || {};
  const road = addr.road || addr.pedestrian || addr.footway || addr.path || '';
  const house = addr.house_number || '';
  const streetLine = [house, road].filter(Boolean).join(' ');
  const landmark =
    data.name && data.name !== road ? data.name : '';
  const city =
    addr.city || addr.town || addr.village || addr.municipality || addr.county || '';
  const neighborhood = addr.neighbourhood || addr.suburb || '';
  const state = addr.state || '';

  const parts = [landmark, streetLine, neighborhood, city, state]
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx);

  const shortParts = [landmark || streetLine || neighborhood, city]
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx);

  return {
    formattedAddress: parts.join(', ') || data.display_name || 'Selected location',
    shortLabel: shortParts.join(', ') || data.display_name || 'Selected location',
    city,
    neighborhood,
  };
}

/**
 * Forward geocoding for addresses, intersections, and landmarks.
 * Uses Photon (OSM-based, autocomplete-friendly) with Nominatim fallback.
 */
export async function searchPlaces(query, { biasCenter, signal } = {}) {
  const trimmed = query?.trim();
  if (!trimmed || trimmed.length < 2) return [];

  try {
    const params = new URLSearchParams({
      q: trimmed,
      limit: '6',
      lang: 'en',
    });
    if (biasCenter?.lat && biasCenter?.lng) {
      params.set('lat', String(biasCenter.lat));
      params.set('lon', String(biasCenter.lng));
    }

    const res = await fetch(`${MAP_CONFIG.geocoderBaseUrl}/api/?${params.toString()}`, {
      signal,
    });

    if (res.ok) {
      const json = await res.json();
      const features = Array.isArray(json?.features) ? json.features : [];
      if (features.length > 0) {
        return features
          .filter((f) => Array.isArray(f?.geometry?.coordinates))
          .map((f, index) => {
            const [lng, lat] = f.geometry.coordinates;
            const props = f.properties || {};
            const labels = buildPhotonLabel(props);
            return {
              id: `${props.osm_type || 'p'}-${props.osm_id || index}-${lat.toFixed(4)}`,
              placeId: props.osm_id ? `osm:${props.osm_type || 'N'}:${props.osm_id}` : null,
              label: labels.primary,
              formattedAddress: labels.full || labels.primary,
              city: labels.city,
              lat,
              lng,
              type: props.osm_value || props.type || 'place',
            };
          });
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  // Fallback to Nominatim search
  const nomParams = new URLSearchParams({
    q: trimmed,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
  });
  const nomRes = await fetch(
    `${MAP_CONFIG.nominatimBaseUrl}/search?${nomParams.toString()}`,
    { signal }
  );
  if (!nomRes.ok) {
    throw new Error('Location search is temporarily unavailable.');
  }
  const nomData = await nomRes.json();
  return (Array.isArray(nomData) ? nomData : []).map((item) => {
    const parsed = buildNominatimLabel(item);
    return {
      id: `nom-${item.place_id}`,
      placeId: item.place_id ? `nominatim:${item.place_id}` : null,
      label: parsed.shortLabel,
      formattedAddress: parsed.formattedAddress,
      city: parsed.city,
      lat: Number(item.lat),
      lng: Number(item.lon),
      type: item.type || 'place',
    };
  });
}

/**
 * Reverse geocodes a coordinate pair into a readable street/landmark address.
 */
export async function reverseGeocode(lat, lng, { signal } = {}) {
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lng),
      zoom: '18',
      addressdetails: '1',
    });
    const res = await fetch(
      `${MAP_CONFIG.nominatimBaseUrl}/reverse?${params.toString()}`,
      { signal }
    );
    if (res.ok) {
      const data = await res.json();
      if (data && !data.error) {
        const parsed = buildNominatimLabel(data);
        return {
          placeId: data.place_id ? `nominatim:${data.place_id}` : null,
          formattedAddress: parsed.formattedAddress,
          shortLabel: parsed.shortLabel,
          city: parsed.city,
          neighborhood: parsed.neighborhood,
          ok: true,
        };
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  // Fallback to Photon reverse
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      lang: 'en',
    });
    const res = await fetch(
      `${MAP_CONFIG.geocoderBaseUrl}/reverse?${params.toString()}`,
      { signal }
    );
    if (res.ok) {
      const json = await res.json();
      const first = json?.features?.[0];
      if (first) {
        const props = first.properties || {};
        const labels = buildPhotonLabel(props);
        return {
          placeId: props.osm_id ? `osm:${props.osm_type || 'N'}:${props.osm_id}` : null,
          formattedAddress: labels.full || labels.primary,
          shortLabel: labels.primary,
          city: labels.city,
          neighborhood: props.district || '',
          ok: true,
        };
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
  }

  // Graceful offline / rate-limit fallback using coordinates
  const coordsLabel = `Pinned location (${formatCoords(lat, lng)})`;
  return {
    placeId: null,
    formattedAddress: coordsLabel,
    shortLabel: coordsLabel,
    city: '',
    neighborhood: '',
    ok: false,
  };
}
