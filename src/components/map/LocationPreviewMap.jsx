import { useEffect, useRef, useState } from 'react';
import { Marker } from 'maplibre-gl';
import { CheckCircle2, MapPin, Pencil } from 'lucide-react';
import BaseMapView from './BaseMapView';
import { formatCoords } from '../../services/mapConfig';

export default function LocationPreviewMap({
  geo,
  locationText,
  onEditLocation,
  compact = false,
}) {
  const [mapInstance, setMapInstance] = useState(null);
  const markerRef = useRef(null);

  const hasCoords = typeof geo?.lat === 'number' && typeof geo?.lng === 'number';
  const displayAddress =
    geo?.formattedAddress || locationText?.trim() || 'Location not specified';

  useEffect(() => {
    if (!mapInstance || !hasCoords) return;

    mapInstance.jumpTo({
      center: [geo.lng, geo.lat],
      zoom: 15.8,
    });

    if (!markerRef.current) {
      const el = document.createElement('div');
      el.className = 'cp-preview-marker';
      markerRef.current = new Marker({ element: el, anchor: 'center' })
        .setLngLat([geo.lng, geo.lat])
        .addTo(mapInstance);
    } else {
      markerRef.current.setLngLat([geo.lng, geo.lat]);
    }
  }, [mapInstance, hasCoords, geo?.lat, geo?.lng]);

  useEffect(() => {
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
    };
  }, []);

  return (
    <div className={`cp-loc-preview-card ${compact ? 'is-compact' : ''}`}>
      {hasCoords && (
        <div className="cp-loc-preview-map">
          <BaseMapView
            initialCenter={{ lat: geo.lat, lng: geo.lng, zoom: 15.8 }}
            interactive={false}
            onMapReady={setMapInstance}
            ariaLabel={`Map preview of ${displayAddress}`}
          />
        </div>
      )}

      <div className="cp-loc-preview-body">
        <div className="cp-loc-preview-meta">
          <div className="cp-loc-preview-kicker">
            <MapPin size={13} strokeWidth={2} />
            <span>Incident Location</span>
            {hasCoords && geo?.confirmed && (
              <span
                className="cp-pill cp-pill-success"
                style={{ height: 20, fontSize: '0.6875rem' }}
              >
                <CheckCircle2 size={11} strokeWidth={2.2} />
                <span>Pinned</span>
              </span>
            )}
          </div>
          <p className="cp-loc-preview-addr">{displayAddress}</p>
          {hasCoords && (
            <span className="cp-loc-preview-coords cp-mono cp-tabular">
              {formatCoords(geo.lat, geo.lng)}
            </span>
          )}
        </div>

        {onEditLocation && (
          <button
            type="button"
            className="cp-btn cp-btn-secondary cp-btn-sm"
            onClick={onEditLocation}
          >
            <Pencil size={12} strokeWidth={2} />
            <span>Edit location</span>
          </button>
        )}
      </div>
    </div>
  );
}
