import { useCallback, useEffect, useRef, useState } from 'react';
import { Marker } from 'maplibre-gl';
import {
  CheckCircle2,
  Crosshair,
  Loader2,
  LocateFixed,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import BaseMapView from './BaseMapView';
import {
  MAP_CONFIG,
  fetchUserLocation,
  formatCoords,
  getCachedUserLocation,
} from '../../services/mapConfig';
import { reverseGeocode, searchPlaces } from '../../services/geocodingService';

function createPinElement() {
  const el = document.createElement('div');
  el.className = 'cp-picker-marker';
  el.innerHTML = `
    <div class="cp-picker-marker-pin">
      <span class="cp-picker-marker-dot"></span>
    </div>
    <div class="cp-picker-marker-shadow"></div>
  `;
  return el;
}

export default function LocationPickerMap({
  geo,
  onChangeGeo,
  onExpand,
  height = 290,
  showExpand = true,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [mapInstance, setMapInstance] = useState(null);

  const markerRef = useRef(null);
  const reverseAbortRef = useRef(null);
  const searchAbortRef = useRef(null);
  const skipNextSearchRef = useRef(false);
  const initialCenterAppliedRef = useRef(false);

  const cachedUser = getCachedUserLocation();
  const activeCenter = geo?.lat && geo?.lng
    ? { lat: geo.lat, lng: geo.lng, zoom: 16 }
    : cachedUser
      ? { lat: cachedUser.lat, lng: cachedUser.lng, zoom: 15.5 }
      : MAP_CONFIG.defaultCenter;

  // Start location picker at user's current location when no pin is placed yet
  useEffect(() => {
    if (!mapInstance || geo?.lat || initialCenterAppliedRef.current) return;
    initialCenterAppliedRef.current = true;
    let cancelled = false;

    fetchUserLocation({ highAccuracy: false })
      .then(({ lat, lng }) => {
        if (cancelled) return;
        mapInstance.flyTo({
          center: [lng, lat],
          zoom: 15.5,
          duration: 500,
        });
      })
      .catch(() => {
        // Keep fallback center if geolocation is unavailable or declined
      });

    return () => {
      cancelled = true;
    };
  }, [mapInstance, geo?.lat]);

  // Debounced forward geocoding search
  const handleSearchInputChange = (val) => {
    skipNextSearchRef.current = false;
    setSearchQuery(val);
    if (val.trim().length < 2) {
      searchAbortRef.current?.abort();
      setSuggestions([]);
      setSearching(false);
      setSearchError('');
      setDropdownOpen(false);
    }
  };

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;

    const timer = setTimeout(async () => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setSearching(true);
      setSearchError('');
      try {
        const bias = mapInstance
          ? {
              lat: mapInstance.getCenter().lat,
              lng: mapInstance.getCenter().lng,
            }
          : MAP_CONFIG.defaultCenter;
        const results = await searchPlaces(trimmed, {
          biasCenter: bias,
          signal: controller.signal,
        });
        setSuggestions(results);
        setDropdownOpen(true);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setSearchError('Could not fetch address suggestions.');
          setSuggestions([]);
        }
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [searchQuery, mapInstance]);

  const performReverseGeocode = useCallback(
    async (lat, lng, source, extra = {}) => {
      reverseAbortRef.current?.abort();
      const controller = new AbortController();
      reverseAbortRef.current = controller;

      setReversing(true);
      try {
        const result = await reverseGeocode(lat, lng, { signal: controller.signal });
        onChangeGeo({
          lat,
          lng,
          formattedAddress: result.formattedAddress,
          shortAddress: result.shortLabel,
          city: result.city || '',
          placeId: result.placeId,
          source,
          confirmed: source === 'manual' || source === 'search',
          accuracyMeters: extra.accuracyMeters ?? null,
          reverseOk: result.ok,
        });
      } catch (err) {
        if (err?.name !== 'AbortError') {
          const fallbackLabel = `Pinned location (${formatCoords(lat, lng)})`;
          onChangeGeo({
            lat,
            lng,
            formattedAddress: fallbackLabel,
            shortAddress: fallbackLabel,
            city: '',
            placeId: null,
            source,
            confirmed: source === 'manual' || source === 'search',
            accuracyMeters: extra.accuracyMeters ?? null,
            reverseOk: false,
          });
        }
      } finally {
        setReversing(false);
      }
    },
    [onChangeGeo]
  );

  // Sync draggable MapLibre marker with geo state without recreating map
  useEffect(() => {
    if (!mapInstance) return;

    if (!geo?.lat || !geo?.lng) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const marker = new Marker({
        element: createPinElement(),
        draggable: true,
        anchor: 'bottom',
      })
        .setLngLat([geo.lng, geo.lat])
        .addTo(mapInstance);

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        performReverseGeocode(lngLat.lat, lngLat.lng, 'manual');
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLngLat([geo.lng, geo.lat]);
    }
  }, [mapInstance, geo?.lat, geo?.lng, performReverseGeocode]);

  useEffect(() => {
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      reverseAbortRef.current?.abort();
      searchAbortRef.current?.abort();
    };
  }, []);

  const handleMapClick = useCallback(
    ({ lat, lng }) => {
      setDropdownOpen(false);
      setGpsError('');
      // Immediately update pin position for instant responsiveness, then reverse geocode
      onChangeGeo({
        lat,
        lng,
        formattedAddress: geo?.formattedAddress || `Pinned (${formatCoords(lat, lng)})`,
        shortAddress: geo?.shortAddress || 'Pinned spot',
        city: geo?.city || '',
        placeId: null,
        source: 'manual',
        confirmed: true,
        accuracyMeters: null,
      });
      performReverseGeocode(lat, lng, 'manual');
    },
    [geo, onChangeGeo, performReverseGeocode]
  );

  const handleSelectSuggestion = (item) => {
    skipNextSearchRef.current = true;
    setDropdownOpen(false);
    setSuggestions([]);
    setSearchQuery(item.formattedAddress);
    setGpsError('');
    onChangeGeo({
      lat: item.lat,
      lng: item.lng,
      formattedAddress: item.formattedAddress,
      shortAddress: item.label,
      city: item.city || '',
      placeId: item.placeId,
      source: 'search',
      confirmed: true,
      accuracyMeters: null,
    });
    mapInstance?.flyTo({
      center: [item.lng, item.lat],
      zoom: 16.5,
      duration: 500,
    });
  };

  const handleUseGps = async () => {
    setLocatingGps(true);
    setGpsError('');
    try {
      const { lat, lng, accuracy } = await fetchUserLocation({
        highAccuracy: true,
        timeout: 7000,
      });
      setLocatingGps(false);
      mapInstance?.flyTo({
        center: [lng, lat],
        zoom: 16.5,
        duration: 550,
      });
      // Mark GPS as unconfirmed initially so user can adjust if photo was taken elsewhere
      performReverseGeocode(lat, lng, 'gps', {
        accuracyMeters: Math.round(accuracy || 0),
      });
    } catch (err) {
      setLocatingGps(false);
      if (err?.code === 1) {
        setGpsError(
          'Location permission denied. Search for an address or tap the map to place the pin.'
        );
      } else {
        setGpsError(
          'Unable to detect current location. Search or tap the map to place the pin.'
        );
      }
    }
  };

  const handleConfirmLocation = () => {
    if (!geo) return;
    onChangeGeo({
      ...geo,
      confirmed: true,
    });
  };

  const handleRecenter = () => {
    if (!mapInstance) return;
    if (geo?.lat && geo?.lng) {
      mapInstance.flyTo({ center: [geo.lng, geo.lat], zoom: 16.5, duration: 400 });
    } else {
      const userLoc = getCachedUserLocation();
      mapInstance.flyTo({
        center: userLoc
          ? [userLoc.lng, userLoc.lat]
          : [MAP_CONFIG.defaultCenter.lng, MAP_CONFIG.defaultCenter.lat],
        zoom: userLoc ? 15.5 : MAP_CONFIG.defaultCenter.zoom,
        duration: 400,
      });
    }
  };

  return (
    <div className="cp-loc-picker">
      {/* Search & GPS Toolbar */}
      <div className="cp-loc-search-row">
        <div className="cp-loc-search-wrap">
          <Search size={15} strokeWidth={1.9} className="cp-loc-search-icon" />
          <input
            type="text"
            className="cp-input cp-input-has-icon cp-loc-search-input"
            placeholder="Search street, intersection, or landmark…"
            value={searchQuery}
            onChange={(e) => handleSearchInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setDropdownOpen(false);
              }
            }}
            onFocus={() => {
              if (suggestions.length > 0) setDropdownOpen(true);
            }}
            aria-label="Search incident address or landmark"
            aria-expanded={dropdownOpen && suggestions.length > 0}
          />
          {searching && (
            <Loader2 size={14} strokeWidth={2} className="cp-spin cp-loc-search-spin" />
          )}
          {searchQuery && !searching && (
            <button
              type="button"
              className="cp-loc-clear-btn"
              onClick={() => {
                setSearchQuery('');
                setSuggestions([]);
                setDropdownOpen(false);
              }}
              aria-label="Clear address search"
            >
              <X size={13} strokeWidth={2} />
            </button>
          )}

          {dropdownOpen && suggestions.length > 0 && (
            <ul className="cp-loc-suggestions" role="listbox" aria-label="Address suggestions">
              {suggestions.map((item) => (
                <li key={item.id} role="option" aria-selected="false">
                  <button
                    type="button"
                    className="cp-loc-suggestion-btn"
                    onClick={() => handleSelectSuggestion(item)}
                  >
                    <MapPin size={14} strokeWidth={1.9} />
                    <div>
                      <span className="cp-loc-sug-title">{item.label}</span>
                      <span className="cp-loc-sug-sub">{item.formattedAddress}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          className="cp-btn cp-btn-secondary"
          onClick={handleUseGps}
          disabled={locatingGps}
          title="Center map on your current GPS position"
        >
          {locatingGps ? (
            <Loader2 size={14} strokeWidth={2} className="cp-spin" />
          ) : (
            <LocateFixed size={15} strokeWidth={1.9} />
          )}
          <span>{locatingGps ? 'Locating…' : 'Use GPS'}</span>
        </button>
      </div>

      {(gpsError || searchError) && (
        <div className="cp-loc-inline-msg" role="status">
          {gpsError || searchError}
        </div>
      )}

      {/* Interactive Map Canvas */}
      <div className="cp-loc-map-frame" style={{ height }}>
        <BaseMapView
          initialCenter={activeCenter}
          onMapReady={setMapInstance}
          onMapClick={handleMapClick}
          ariaLabel="Incident location picker map. Tap to place pin or drag marker."
        />

        {/* Map Hint Pill */}
        <div className="cp-loc-map-hint" aria-hidden="true">
          {geo ? 'Drag pin or tap map to adjust' : 'Tap map or search to place pin'}
        </div>

        {/* Zoom & Recenter Controls */}
        <div className="cp-map-controls" aria-label="Location map controls">
          <button
            type="button"
            className="cp-map-ctrl-btn"
            onClick={() => mapInstance?.zoomIn({ duration: 200 })}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <Plus size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="cp-map-ctrl-btn"
            onClick={() => mapInstance?.zoomOut({ duration: 200 })}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <Minus size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="cp-map-ctrl-btn"
            onClick={handleRecenter}
            aria-label="Recenter map"
            title="Recenter map"
          >
            <Crosshair size={14} strokeWidth={2} />
          </button>
          {showExpand && onExpand && (
            <button
              type="button"
              className="cp-map-ctrl-btn"
              onClick={onExpand}
              aria-label="Expand location picker"
              title="Expand map"
            >
              <Maximize2 size={14} strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Selected Address & Explicit Confirmation Strip */}
      <div className="cp-loc-status-bar">
        {geo ? (
          <>
            <div className="cp-loc-status-info">
              <div className="cp-loc-status-badges">
                <span
                  className={`cp-pill ${
                    geo.confirmed ? 'cp-pill-success' : 'cp-pill-warning'
                  }`}
                >
                  {geo.confirmed ? (
                    <>
                      <CheckCircle2 size={12} strokeWidth={2.2} />
                      <span>Confirmed location</span>
                    </>
                  ) : (
                    <span>GPS detected · Verify spot</span>
                  )}
                </span>
                <span className="cp-loc-coords cp-mono cp-tabular">
                  {formatCoords(geo.lat, geo.lng)}
                </span>
              </div>
              <p className="cp-loc-address-text">
                {reversing ? 'Looking up street address…' : geo.formattedAddress}
              </p>
            </div>

            {!geo.confirmed && (
              <button
                type="button"
                className="cp-btn cp-btn-primary cp-btn-sm"
                onClick={handleConfirmLocation}
              >
                <CheckCircle2 size={13} strokeWidth={2} />
                <span>Confirm pin</span>
              </button>
            )}
          </>
        ) : (
          <div className="cp-loc-empty-status">
            <MapPin size={15} strokeWidth={1.9} />
            <span>
              No pin placed yet. Search an address, tap anywhere on the map, or use GPS.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
