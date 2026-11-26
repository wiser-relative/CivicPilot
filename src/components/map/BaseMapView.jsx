import { useEffect, useRef, useState } from 'react';
import {
  AttributionControl,
  Map as MapLibreMap,
  setWorkerUrl,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MAP_CONFIG } from '../../services/mapConfig';

let workerConfigured = false;
function ensureMapLibreWorker() {
  if (!workerConfigured && typeof window !== 'undefined') {
    setWorkerUrl(maplibreWorkerUrl);
    workerConfigured = true;
  }
}

export default function BaseMapView({
  initialCenter = MAP_CONFIG.defaultCenter,
  interactive = true,
  className = '',
  onMapReady,
  onMapClick,
  ariaLabel = 'Interactive map',
  children,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const initialCenterRef = useRef(initialCenter);
  const onMapReadyRef = useRef(onMapReady);
  const onMapClickRef = useRef(onMapClick);
  const fallbackStepRef = useRef(0);

  const [mapInstance, setMapInstance] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'

  useEffect(() => {
    onMapReadyRef.current = onMapReady;
    onMapClickRef.current = onMapClick;
  }, [onMapReady, onMapClick]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    ensureMapLibreWorker();

    const startCenter = initialCenterRef.current;
    let map;
    try {
      map = new MapLibreMap({
        container: el,
        style: MAP_CONFIG.primaryStyleUrl,
        center: [startCenter.lng, startCenter.lat],
        zoom: startCenter.zoom ?? 13,
        interactive,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: false,
      });
    } catch {
      queueMicrotask(() => setStatus('error'));
      return;
    }

    map.addControl(new AttributionControl({ compact: true }), 'bottom-right');

    map.on('load', () => {
      setStatus('ready');
      onMapReadyRef.current?.(map);
    });

    map.on('error', () => {
      if (fallbackStepRef.current === 0) {
        fallbackStepRef.current = 1;
        try {
          map.setStyle(MAP_CONFIG.fallbackStyleUrl);
        } catch {
          fallbackStepRef.current = 2;
          map.setStyle(MAP_CONFIG.rasterFallbackStyle);
        }
      } else if (fallbackStepRef.current === 1) {
        fallbackStepRef.current = 2;
        try {
          map.setStyle(MAP_CONFIG.rasterFallbackStyle);
        } catch {
          setStatus('error');
        }
      }
    });

    const handleClick = (e) => {
      onMapClickRef.current?.({
        lat: e.lngLat.lat,
        lng: e.lngLat.lng,
        originalEvent: e.originalEvent,
      });
    };

    map.on('click', handleClick);

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(el);

    mapRef.current = map;
    queueMicrotask(() => setMapInstance(map));

    return () => {
      resizeObserver.disconnect();
      map.off('click', handleClick);
      map.remove();
      mapRef.current = null;
      setMapInstance(null);
    };
  }, [interactive]);

  return (
    <div className={`cp-map-engine-wrap ${className}`}>
      <div
        ref={containerRef}
        className="cp-map-engine-canvas"
        role="region"
        aria-label={ariaLabel}
      />

      {status === 'loading' && (
        <div className="cp-map-loading-overlay" aria-hidden="true">
          <div className="cp-map-loading-pill">Loading map tiles…</div>
        </div>
      )}

      {status === 'error' && (
        <div className="cp-map-error-overlay" role="alert">
          <p>Map tiles could not be initialized on this device.</p>
          <span>You can still search or type the street address above.</span>
        </div>
      )}

      {typeof children === 'function'
        ? children({ map: mapInstance, ready: status === 'ready' })
        : children}
    </div>
  );
}
