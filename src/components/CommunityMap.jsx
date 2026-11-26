import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { LngLatBounds, Marker } from 'maplibre-gl';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Droplets,
  Filter,
  Lightbulb,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Minus,
  Plus,
  Scan,
  Search,
  ShieldCheck,
  Trash2,
  Trees,
  Users,
  X,
} from 'lucide-react';
import BaseMapView from './map/BaseMapView';
import { ISSUE_CATEGORIES, ISSUE_STATUSES, MAP_ISSUES } from '../data/mapIssues';
import {
  MAP_CONFIG,
  fetchUserLocation,
  getCachedUserLocation,
} from '../services/mapConfig';
import { searchPlaces } from '../services/geocodingService';

const CATEGORY_META = {
  roads: { label: 'Roads', color: '#b45309', bg: '#fef3c7', text: '#92400e', icon: AlertTriangle },
  lighting: { label: 'Streetlights', color: '#1d4ed8', bg: '#dbeafe', text: '#1e40af', icon: Lightbulb },
  sanitation: { label: 'Sanitation', color: '#6b4f3a', bg: '#f3ede8', text: '#573f2d', icon: Trash2 },
  parks: { label: 'Parks', color: '#15803d', bg: '#dcfce7', text: '#166534', icon: Trees },
  water: { label: 'Water', color: '#0f766e', bg: '#ccfbf1', text: '#115e59', icon: Droplets },
};

// Crisp 14x14 Lucide-aligned SVG paths for MapLibre DOM markers
const MARKER_SVG_PATHS = {
  roads:
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  lighting:
    '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  sanitation:
    '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  parks:
    '<path d="m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z"/><path d="M12 22v-3"/>',
  water:
    '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
};

const DATE_FILTERS = [
  { id: 'all', label: 'Any time' },
  { id: '24h', label: 'Last 24h' },
  { id: '7d', label: 'Last 7 days' },
];

function getStatusPillClass(status) {
  switch (status) {
    case 'Prioritized':
      return 'cp-pill-danger';
    case 'Dispatched':
    case 'Scheduled':
      return 'cp-pill-accent';
    case 'Clustered':
      return 'cp-pill-warning';
    case 'Queued (New)':
      return 'cp-pill-success';
    default:
      return 'cp-pill-neutral';
  }
}

/**
 * Groups markers purely by screen-pixel proximity when zoomed out,
 * keeping area zoom groups visually distinct from multi-report hotspots.
 */
function buildProximityClusters(issues, map, zoomLevel) {
  if (!map || zoomLevel >= 12.3 || issues.length <= 1) {
    return issues.map((issue) => ({ type: 'issue', issue }));
  }

  const thresholdPx = 46;
  const projected = issues.map((issue) => ({
    issue,
    pt: map.project([issue.lng, issue.lat]),
  }));

  const visited = new Set();
  const nodes = [];

  for (let i = 0; i < projected.length; i += 1) {
    if (visited.has(i)) continue;
    visited.add(i);

    const group = [projected[i]];
    for (let j = i + 1; j < projected.length; j += 1) {
      if (visited.has(j)) continue;
      const dx = projected[i].pt.x - projected[j].pt.x;
      const dy = projected[i].pt.y - projected[j].pt.y;
      if (Math.hypot(dx, dy) <= thresholdPx) {
        visited.add(j);
        group.push(projected[j]);
      }
    }

    if (group.length === 1) {
      nodes.push({ type: 'issue', issue: group[0].issue });
    } else {
      const avgLat =
        group.reduce((sum, g) => sum + g.issue.lat, 0) / group.length;
      const avgLng =
        group.reduce((sum, g) => sum + g.issue.lng, 0) / group.length;
      nodes.push({
        type: 'proximity',
        id: `prox-${group.map((g) => g.issue.id).join('-')}`,
        lat: avgLat,
        lng: avgLng,
        items: group.map((g) => g.issue),
      });
    }
  }

  return nodes;
}

export default function CommunityMap({ extraIssues = [] }) {
  const allIssues = useMemo(
    () => [...extraIssues, ...MAP_ISSUES],
    [extraIssues]
  );

  const [activeCategory, setActiveCategory] = useState('all');
  const [activeStatus, setActiveStatus] = useState('All Statuses');
  const [activeDate, setActiveDate] = useState('all');
  const [filterNowMs, setFilterNowMs] = useState(() => Date.now());
  const [searchQuery, setSearchQuery] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  const [selectedId, setSelectedId] = useState(extraIssues[0]?.id || null);
  const [detailModalIssue, setDetailModalIssue] = useState(null);
  const [mobileView, setMobileView] = useState('map'); // 'map' | 'list'
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const initialMapCenter = useMemo(() => {
    const newest = extraIssues[0];
    if (typeof newest?.lat === 'number' && typeof newest?.lng === 'number') {
      return { lat: newest.lat, lng: newest.lng, zoom: 14.5 };
    }
    const cached = getCachedUserLocation();
    if (cached) {
      return { lat: cached.lat, lng: cached.lng, zoom: 14.2 };
    }
    return MAP_CONFIG.defaultCenter;
  }, [extraIssues]);

  const [mapInstance, setMapInstance] = useState(null);
  const [zoomLevel, setZoomLevel] = useState(initialMapCenter.zoom);
  const [locatingUser, setLocatingUser] = useState(false);
  const [userCentered, setUserCentered] = useState(() =>
    Boolean(extraIssues.length === 0 && getCachedUserLocation())
  );
  const [mapNotice, setMapNotice] = useState(() =>
    extraIssues.length === 0 && getCachedUserLocation()
      ? 'Centered on your current location'
      : ''
  );

  const markersRef = useRef([]);
  const userMarkerRef = useRef(null);
  const placeAbortRef = useRef(null);
  const initialLocateAttemptedRef = useRef(false);

  const filteredIssues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cutoff =
      activeDate === '24h'
        ? filterNowMs - 24 * 60 * 60 * 1000
        : activeDate === '7d'
          ? filterNowMs - 7 * 24 * 60 * 60 * 1000
          : null;

    return allIssues.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (activeStatus !== 'All Statuses' && item.status !== activeStatus) {
        return false;
      }
      if (cutoff && item.reportedAt) {
        const ts = Date.parse(item.reportedAt);
        if (!Number.isNaN(ts) && ts < cutoff) return false;
      }
      if (q) {
        const haystack = `${item.title} ${item.location} ${item.locality || ''} ${item.categoryLabel} ${item.summary}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allIssues, activeCategory, activeStatus, activeDate, filterNowMs, searchQuery]);

  const selectedIssue = useMemo(() => {
    if (!selectedId) return null;
    return filteredIssues.find((item) => item.id === selectedId) || null;
  }, [filteredIssues, selectedId]);

  const stats = useMemo(() => {
    const totalReports = filteredIssues.reduce(
      (sum, item) => sum + item.reportCount,
      0
    );
    const hotspotCount = filteredIssues.filter((item) => item.isCluster).length;
    return { totalReports, hotspotCount, issueCount: filteredIssues.length };
  }, [filteredIssues]);

  const hasActiveFilters =
    activeCategory !== 'all' ||
    activeStatus !== 'All Statuses' ||
    activeDate !== 'all' ||
    searchQuery.trim().length > 0;

  const handleSearchChange = (val) => {
    setSearchQuery(val);
    if (val.trim().length < 3) {
      placeAbortRef.current?.abort();
      setPlaceSuggestions([]);
      setSearchingPlaces(false);
    }
  };

  // Debounced place search for jumping map to any locality/street
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) return;

    const timer = setTimeout(async () => {
      placeAbortRef.current?.abort();
      const controller = new AbortController();
      placeAbortRef.current = controller;
      setSearchingPlaces(true);
      try {
        const center = mapInstance
          ? {
              lat: mapInstance.getCenter().lat,
              lng: mapInstance.getCenter().lng,
            }
          : MAP_CONFIG.defaultCenter;
        const results = await searchPlaces(trimmed, {
          biasCenter: center,
          signal: controller.signal,
        });
        setPlaceSuggestions(results.slice(0, 3));
      } catch {
        setPlaceSuggestions([]);
      } finally {
        setSearchingPlaces(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery, mapInstance]);

  // Listen to zoomend on MapLibre so proximity groups update cleanly
  useEffect(() => {
    if (!mapInstance) return;
    const handleZoomEnd = () => {
      setZoomLevel(Number(mapInstance.getZoom().toFixed(2)));
    };
    mapInstance.on('zoomend', handleZoomEnd);
    return () => {
      mapInstance.off('zoomend', handleZoomEnd);
    };
  }, [mapInstance]);

  // Fit bounds when extraIssues arrive from user's session
  useEffect(() => {
    if (!mapInstance || extraIssues.length === 0) return;
    const newest = extraIssues[0];
    if (typeof newest?.lat === 'number' && typeof newest?.lng === 'number') {
      mapInstance.flyTo({
        center: [newest.lng, newest.lat],
        zoom: 14.5,
        duration: 600,
      });
    }
  }, [mapInstance, extraIssues]);

  const handleSelectIssue = useCallback(
    (issue, { panMap = true } = {}) => {
      setSelectedId(issue.id);
      setUserCentered(false);
      if (panMap && mapInstance && typeof issue.lat === 'number') {
        mapInstance.flyTo({
          center: [issue.lng, issue.lat],
          zoom: Math.max(mapInstance.getZoom(), 14.2),
          duration: 480,
        });
      }
    },
    [mapInstance]
  );

  // Sync MapLibre markers cleanly without recreating map instance
  useEffect(() => {
    if (!mapInstance) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const validIssues = filteredIssues.filter(
      (i) => typeof i.lat === 'number' && typeof i.lng === 'number'
    );
    const nodes = buildProximityClusters(validIssues, mapInstance, zoomLevel);

    nodes.forEach((node) => {
      if (node.type === 'proximity') {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'cp-gl-proximity-marker';
        el.setAttribute(
          'aria-label',
          `${node.items.length} nearby issues in this area. Click to zoom in.`
        );
        el.innerHTML = `
          <span class="cp-gl-prox-count">${node.items.length}</span>
          <span class="cp-gl-marker-tip">${node.items.length} issues nearby · Click to zoom in</span>
        `;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          mapInstance.easeTo({
            center: [node.lng, node.lat],
            zoom: Math.max(mapInstance.getZoom() + 2, 13.8),
            duration: 420,
          });
        });

        const marker = new Marker({ element: el, anchor: 'center' })
          .setLngLat([node.lng, node.lat])
          .addTo(mapInstance);
        markersRef.current.push(marker);
        return;
      }

      const { issue } = node;
      const isSelected = selectedIssue?.id === issue.id;
      const svgPath = MARKER_SVG_PATHS[issue.category] || MARKER_SVG_PATHS.roads;
      const catInfo = CATEGORY_META[issue.category] || CATEGORY_META.roads;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `cp-gl-marker is-cat-${issue.category} ${
        issue.isCluster ? 'is-hotspot' : 'is-single'
      } ${isSelected ? 'is-selected' : ''}`;
      el.setAttribute(
        'aria-label',
        `${catInfo.label}: ${issue.title} (${issue.reportCount} ${
          issue.reportCount === 1 ? 'report' : 'reports'
        })`
      );

      el.innerHTML = `
        ${issue.isCluster ? '<span class="cp-gl-cluster-ring" aria-hidden="true"></span>' : ''}
        <span class="cp-gl-marker-core">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${svgPath}</svg>
          ${issue.isCluster ? `<span class="cp-gl-cluster-num">${issue.reportCount}</span>` : ''}
        </span>
        <span class="cp-gl-marker-tip">
          <strong>${catInfo.label}</strong> · ${issue.title}
        </span>
      `;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        handleSelectIssue(issue, { panMap: true });
      });

      const marker = new Marker({ element: el, anchor: 'center' })
        .setLngLat([issue.lng, issue.lat])
        .addTo(mapInstance);
      markersRef.current.push(marker);
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
    };
  }, [mapInstance, filteredIssues, selectedIssue?.id, zoomLevel, handleSelectIssue]);

  useEffect(() => {
    return () => {
      userMarkerRef.current?.remove();
      placeAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!detailModalIssue) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDetailModalIssue(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailModalIssue]);

  const handleFitVisibleReports = () => {
    if (!mapInstance) return;
    setUserCentered(false);
    setMapNotice('');
    const pts = filteredIssues.filter(
      (i) => typeof i.lat === 'number' && typeof i.lng === 'number'
    );
    if (pts.length === 0) {
      mapInstance.flyTo({
        center: [MAP_CONFIG.defaultCenter.lng, MAP_CONFIG.defaultCenter.lat],
        zoom: MAP_CONFIG.defaultCenter.zoom,
        duration: 450,
      });
      return;
    }
    if (pts.length === 1) {
      mapInstance.flyTo({
        center: [pts[0].lng, pts[0].lat],
        zoom: 15,
        duration: 450,
      });
      return;
    }
    const bounds = new LngLatBounds();
    pts.forEach((p) => bounds.extend([p.lng, p.lat]));
    mapInstance.fitBounds(bounds, { padding: 64, maxZoom: 14.5, duration: 500 });
  };

  const placeUserMarker = useCallback((map, lat, lng) => {
    if (!map) return;
    if (!userMarkerRef.current) {
      const wrap = document.createElement('div');
      wrap.className = 'cp-user-loc-wrap';
      wrap.title = 'Your current location';
      wrap.innerHTML = `
        <span class="cp-user-loc-pulse" aria-hidden="true"></span>
        <span class="cp-user-loc-dot"></span>
        <span class="cp-user-loc-label">You</span>
      `;
      userMarkerRef.current = new Marker({
        element: wrap,
        anchor: 'center',
      })
        .setLngLat([lng, lat])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([lng, lat]);
    }
  }, []);

  // Automatically start from user's current location when map initializes
  useEffect(() => {
    if (!mapInstance || extraIssues.length > 0 || initialLocateAttemptedRef.current) {
      return;
    }
    initialLocateAttemptedRef.current = true;
    let cancelled = false;

    const cached = getCachedUserLocation();
    if (cached) {
      placeUserMarker(mapInstance, cached.lat, cached.lng);
    }

    fetchUserLocation({ highAccuracy: false })
      .then(({ lat, lng }) => {
        if (cancelled) return;
        placeUserMarker(mapInstance, lat, lng);
        setUserCentered(true);
        setMapNotice('Centered on your current location');
        mapInstance.flyTo({
          center: [lng, lat],
          zoom: 14.2,
          duration: 550,
        });
      })
      .catch(() => {
        // Silently keep fallback bounds if user denies permission on initial load
      });

    return () => {
      cancelled = true;
    };
  }, [mapInstance, extraIssues.length, placeUserMarker]);

  const handleCenterOnUser = async () => {
    setLocatingUser(true);
    setMapNotice('');
    try {
      const { lat, lng } = await fetchUserLocation({ highAccuracy: true, timeout: 7000 });
      setLocatingUser(false);
      setUserCentered(true);
      setMapNotice('Centered on your current location');
      setMobileView('map');
      if (mapInstance) {
        placeUserMarker(mapInstance, lat, lng);
        mapInstance.flyTo({
          center: [lng, lat],
          zoom: 14.5,
          duration: 600,
        });
      }
    } catch (err) {
      setLocatingUser(false);
      setUserCentered(false);
      if (err?.code === 1) {
        setMapNotice('Location permission declined. Allow location access in your browser to jump here.');
      } else {
        setMapNotice('Could not determine your current location right now.');
      }
    }
  };

  const handleClearFilters = () => {
    setActiveCategory('all');
    setActiveStatus('All Statuses');
    setActiveDate('all');
    setSearchQuery('');
    setPlaceSuggestions([]);
  };

  const handleJumpToPlace = (place) => {
    setPlaceSuggestions([]);
    setUserCentered(false);
    if (mapInstance) {
      mapInstance.flyTo({
        center: [place.lng, place.lat],
        zoom: 14.5,
        duration: 550,
      });
    }
    setMobileView('map');
  };

  const SelectedCatMeta = selectedIssue
    ? CATEGORY_META[selectedIssue.category] || CATEGORY_META.roads
    : null;
  const SelectedCatIcon = SelectedCatMeta?.icon || MapPin;

  return (
    <section id="community-map" className="cp-map-page cp-anim-page">
      <div className="cp-container">
        {/* Top Header */}
        <div className="cp-map-header">
          <div>
            <div className="cp-section-kicker">Community Map</div>
            <h1 className="cp-map-title">Active neighbourhood reports</h1>
            <p className="cp-map-subtitle">
              See reported street, lighting, sanitation, and drainage issues across the area. Locations are rounded to the nearest block.
            </p>
          </div>

          <div className="cp-map-header-right">
            <div className="cp-map-stats cp-tabular">
              <span>
                <strong>{stats.totalReports}</strong> resident reports
              </span>
              <span className="cp-map-stat-sep" aria-hidden="true" />
              <span>
                <strong>{stats.issueCount}</strong> active issues
              </span>
              <span className="cp-map-stat-sep" aria-hidden="true" />
              <span>
                <strong>{stats.hotspotCount}</strong> multi-report hotspots
              </span>
            </div>

            <Link to="/" className="cp-btn cp-btn-primary">
              <span>Report Issue</span>
              <ArrowRight size={14} strokeWidth={2} />
            </Link>
          </div>
        </div>

        {/* Mobile View Switcher & Filter Toggle */}
        <div className="cp-map-mobile-bar">
          <div className="cp-segmented" role="tablist" aria-label="Map or list view">
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'map'}
              className={`cp-seg-btn ${mobileView === 'map' ? 'is-active' : ''}`}
              onClick={() => setMobileView('map')}
            >
              <MapIcon size={13} strokeWidth={2} />
              <span>Map</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'list'}
              className={`cp-seg-btn ${mobileView === 'list' ? 'is-active' : ''}`}
              onClick={() => setMobileView('list')}
            >
              <List size={13} strokeWidth={2} />
              <span>Issues ({filteredIssues.length})</span>
            </button>
          </div>

          <div className="cp-map-mobile-actions">
            <button
              type="button"
              className={`cp-btn cp-btn-secondary cp-btn-sm ${
                userCentered ? 'is-active' : ''
              }`}
              onClick={handleCenterOnUser}
              disabled={locatingUser}
            >
              {locatingUser ? (
                <Loader2 size={13} strokeWidth={2} className="cp-spin" />
              ) : (
                <LocateFixed size={13} strokeWidth={2} />
              )}
              <span>My Location</span>
            </button>

            <button
              type="button"
              className={`cp-btn cp-btn-secondary cp-btn-sm ${
                mobileFiltersOpen ? 'is-active' : ''
              }`}
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
            >
              <Filter size={13} strokeWidth={2} />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {/* Category Color Key & Attribute Filter Strip */}
        <div
          className={`cp-map-filter-strip ${
            mobileFiltersOpen ? 'is-mobile-open' : ''
          }`}
        >
          <div
            className="cp-filter-bar"
            role="tablist"
            aria-label="Issue category filters"
          >
            {ISSUE_CATEGORIES.map((category) => {
              const count =
                category.id === 'all'
                  ? allIssues.length
                  : allIssues.filter((i) => i.category === category.id).length;
              const isActive = activeCategory === category.id;
              const catMeta = CATEGORY_META[category.id];
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`cp-filter-chip ${isActive ? 'is-active' : ''}`}
                  onClick={() => setActiveCategory(category.id)}
                >
                  {catMeta && (
                    <span
                      className="cp-filter-swatch"
                      style={{ backgroundColor: catMeta.color }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{category.label}</span>
                  <span className="cp-filter-count cp-tabular">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="cp-map-secondary-filters">
            <label className="cp-sr-only" htmlFor="cp-status-filter">
              Filter by status
            </label>
            <select
              id="cp-status-filter"
              className="cp-select"
              value={activeStatus}
              onChange={(e) => setActiveStatus(e.target.value)}
            >
              {ISSUE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <label className="cp-sr-only" htmlFor="cp-date-filter">
              Filter by date
            </label>
            <select
              id="cp-date-filter"
              className="cp-select"
              value={activeDate}
              onChange={(e) => {
                setFilterNowMs(Date.now());
                setActiveDate(e.target.value);
              }}
            >
              {DATE_FILTERS.map((df) => (
                <option key={df.id} value={df.id}>
                  {df.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                className="cp-btn cp-btn-ghost cp-btn-sm"
                onClick={handleClearFilters}
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Main Split Map Workspace */}
        <div
          className={`cp-surface cp-map-console ${
            mobileView === 'list' ? 'is-mobile-list' : 'is-mobile-map'
          }`}
        >
          {/* Left Sidebar: Search & Scannable Issue Directory */}
          <aside
            className="cp-map-sidebar"
            aria-label="Issue search and directory"
          >
            <div className="cp-map-sidebar-search">
              <div className="cp-input-icon-wrap">
                <Search size={14} strokeWidth={2} />
                <input
                  type="text"
                  className="cp-input cp-input-has-icon"
                  placeholder="Search issue, street, or neighbourhood…"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  aria-label="Search community reports or places"
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="cp-loc-clear-btn"
                    onClick={() => {
                      setSearchQuery('');
                      setPlaceSuggestions([]);
                    }}
                    aria-label="Clear search"
                  >
                    <X size={13} strokeWidth={2} />
                  </button>
                )}
              </div>

              {(searchingPlaces || placeSuggestions.length > 0) && (
                <div className="cp-place-jump-box">
                  <div className="cp-place-jump-head">
                    {searchingPlaces ? 'Finding places…' : 'Jump map to place'}
                  </div>
                  {placeSuggestions.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      className="cp-place-jump-item"
                      onClick={() => handleJumpToPlace(pl)}
                    >
                      <MapPin size={12} strokeWidth={2} />
                      <span>{pl.formattedAddress}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="cp-map-sidebar-head">
              <span>Reported Issues</span>
              <span className="cp-map-sidebar-count cp-tabular">
                {filteredIssues.length} shown
              </span>
            </div>

            {/* Readable Issue Directory */}
            <div className="cp-issue-list" role="list">
              {filteredIssues.length === 0 ? (
                <div className="cp-empty-list">
                  <p>No reports match your current filters.</p>
                  <button
                    type="button"
                    className="cp-btn cp-btn-secondary cp-btn-sm"
                    onClick={handleClearFilters}
                  >
                    Clear all filters
                  </button>
                </div>
              ) : (
                filteredIssues.map((issue) => {
                  const isSelected = selectedIssue?.id === issue.id;
                  const catInfo = CATEGORY_META[issue.category] || CATEGORY_META.roads;
                  return (
                    <button
                      key={issue.id}
                      type="button"
                      role="listitem"
                      className={`cp-issue-row ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => {
                        handleSelectIssue(issue, { panMap: true });
                        setMobileView('map');
                      }}
                    >
                      <div className="cp-issue-row-top">
                        <span
                          className="cp-issue-cat-tag"
                          style={{
                            color: catInfo.text,
                            backgroundColor: catInfo.bg,
                          }}
                        >
                          <span
                            className="cp-issue-cat-dot"
                            style={{ backgroundColor: catInfo.color }}
                          />
                          <span>{catInfo.label}</span>
                        </span>

                        <span className={`cp-pill cp-pill-compact ${getStatusPillClass(issue.status)}`}>
                          {issue.status}
                        </span>
                      </div>

                      <div className="cp-issue-row-title">{issue.title}</div>

                      <div className="cp-issue-row-footer">
                        <span className="cp-issue-row-sub">
                          <MapPin size={11} strokeWidth={2} />
                          <span>{issue.locality || issue.location}</span>
                          <span>·</span>
                          <span>{issue.reportedAgo}</span>
                        </span>

                        <span
                          className={`cp-issue-row-badge cp-tabular ${
                            issue.isCluster ? 'is-cluster' : ''
                          }`}
                        >
                          {issue.reportCount === 1
                            ? '1 report'
                            : `${issue.reportCount} reports`}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right: Real Geographical MapLibre Canvas */}
          <div className="cp-map-canvas-wrap">
            <div className="cp-map-viewport">
              <BaseMapView
                initialCenter={initialMapCenter}
                onMapReady={setMapInstance}
                ariaLabel="Community civic issues map"
              />

              {/* Top-left Status & Location Banner */}
              <div className="cp-map-overlay-top-left">
                <div className="cp-map-zoom-tag cp-tabular">
                  <span>Zoom {Math.round((zoomLevel / 13) * 100)}%</span>
                  {mapNotice && (
                    <>
                      <span>·</span>
                      <span>{mapNotice}</span>
                    </>
                  )}
                </div>

                {userCentered && (
                  <button
                    type="button"
                    className="cp-map-reset-chip cp-anim-fade"
                    onClick={handleFitVisibleReports}
                  >
                    <Scan size={12} strokeWidth={2} />
                    <span>Show all reports</span>
                  </button>
                )}
              </div>

              {/* Top-right Map Controls + Prominent My Location Button */}
              <div className="cp-map-top-right-stack">
                <button
                  type="button"
                  className={`cp-map-locate-pill ${userCentered ? 'is-active' : ''}`}
                  onClick={handleCenterOnUser}
                  disabled={locatingUser}
                  aria-label="Go to my current location"
                  title="Jump to your current GPS location"
                >
                  {locatingUser ? (
                    <Loader2 size={14} strokeWidth={2} className="cp-spin" />
                  ) : (
                    <LocateFixed size={14} strokeWidth={2} />
                  )}
                  <span>{locatingUser ? 'Locating…' : 'My Location'}</span>
                </button>

                <div className="cp-map-controls-inline" aria-label="Map zoom controls">
                  <button
                    type="button"
                    className="cp-map-ctrl-btn"
                    onClick={() => mapInstance?.zoomIn({ duration: 220 })}
                    aria-label="Zoom in"
                    title="Zoom in"
                  >
                    <Plus size={15} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="cp-map-ctrl-btn"
                    onClick={() => mapInstance?.zoomOut({ duration: 220 })}
                    aria-label="Zoom out"
                    title="Zoom out"
                  >
                    <Minus size={15} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="cp-map-ctrl-btn"
                    onClick={handleFitVisibleReports}
                    aria-label="Fit all visible reports"
                    title="Fit all reports"
                  >
                    <Scan size={14} strokeWidth={2} />
                  </button>
                </div>
              </div>

              {/* Floating Selected Issue Card (Desktop) */}
              {selectedIssue && SelectedCatMeta && (
                <div
                  key={selectedIssue.id}
                  className="cp-map-floating-card cp-anim-slide-up"
                  role="region"
                  aria-label="Selected issue summary"
                >
                  <div className="cp-inspector-top">
                    <div className="cp-inspector-badges">
                      <span
                        className="cp-pill"
                        style={{
                          backgroundColor: SelectedCatMeta.bg,
                          color: SelectedCatMeta.text,
                          borderColor: 'transparent',
                        }}
                      >
                        <SelectedCatIcon size={11} strokeWidth={2.2} />
                        <span>{selectedIssue.categoryLabel}</span>
                      </span>
                      <span className={`cp-pill ${getStatusPillClass(selectedIssue.status)}`}>
                        {selectedIssue.status}
                      </span>
                    </div>

                    <button
                      type="button"
                      className="cp-icon-close-btn"
                      onClick={() => setSelectedId(null)}
                      aria-label="Close issue card"
                    >
                      <X size={15} strokeWidth={2} />
                    </button>
                  </div>

                  <h2 className="cp-map-card-title">{selectedIssue.title}</h2>

                  <div className="cp-inspector-meta">
                    <span>
                      <MapPin size={13} strokeWidth={2} />
                      {selectedIssue.location}
                    </span>
                    <span>
                      <Clock size={13} strokeWidth={2} />
                      {selectedIssue.reportedAgo}
                    </span>
                  </div>

                  <p className="cp-map-card-summary">{selectedIssue.summary}</p>

                  <div className="cp-map-card-footer">
                    <span className="cp-map-card-reporters">
                      <Users size={13} strokeWidth={2} />
                      <span>
                        {selectedIssue.reportCount === 1
                          ? '1 resident report'
                          : `${selectedIssue.reportCount} residents reported`}
                      </span>
                    </span>

                    <div className="cp-map-card-btns">
                      <button
                        type="button"
                        className="cp-btn cp-btn-primary cp-btn-sm"
                        onClick={() => setDetailModalIssue(selectedIssue)}
                      >
                        Full Details
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Mobile Bottom Sheet for Selected Issue */}
              {selectedIssue && SelectedCatMeta && (
                <div
                  className="cp-mobile-bottom-sheet cp-anim-slide-up"
                  role="region"
                  aria-label="Selected issue summary"
                >
                  <div className="cp-inspector-top">
                    <div className="cp-inspector-badges">
                      <span
                        className="cp-pill"
                        style={{
                          backgroundColor: SelectedCatMeta.bg,
                          color: SelectedCatMeta.text,
                          borderColor: 'transparent',
                        }}
                      >
                        {selectedIssue.categoryLabel}
                      </span>
                      <span className={`cp-pill ${getStatusPillClass(selectedIssue.status)}`}>
                        {selectedIssue.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="cp-icon-close-btn"
                      onClick={() => setSelectedId(null)}
                      aria-label="Close bottom sheet"
                    >
                      <X size={15} strokeWidth={2} />
                    </button>
                  </div>
                  <h3 className="cp-inspector-title">{selectedIssue.title}</h3>
                  <div className="cp-inspector-meta">
                    <span>
                      <MapPin size={12} strokeWidth={2} />
                      {selectedIssue.location}
                    </span>
                    <span>
                      {selectedIssue.reportCount === 1
                        ? '1 report'
                        : `${selectedIssue.reportCount} reports`}
                    </span>
                  </div>
                  <div className="cp-inspector-actions">
                    <button
                      type="button"
                      className="cp-btn cp-btn-primary cp-btn-sm"
                      onClick={() => setDetailModalIssue(selectedIssue)}
                    >
                      View full report
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Clear Plain-English Map Key */}
            <div className="cp-map-legend">
              <div className="cp-legend-items">
                <div className="cp-legend-item">
                  <span className="cp-legend-dot cp-legend-single" />
                  <span>Pin color = Issue category</span>
                </div>
                <div className="cp-legend-item">
                  <span className="cp-legend-pill cp-tabular">7</span>
                  <span>Number badge = Multiple neighbour reports</span>
                </div>
                <div className="cp-legend-item">
                  <span className="cp-legend-dot cp-legend-proximity" />
                  <span>Dashed circle = Area group (click to zoom)</span>
                </div>
              </div>

              <span className="cp-legend-note">
                <ShieldCheck size={12} strokeWidth={2} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                Block-level privacy locations
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Full Report Modal */}
      {detailModalIssue &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="cp-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={detailModalIssue.title}
            onClick={() => setDetailModalIssue(null)}
          >
            <div
              className="cp-modal-dialog cp-report-detail-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cp-modal-head">
                <span>Report Details · {detailModalIssue.id}</span>
                <button
                  type="button"
                  className="cp-icon-close-btn"
                  onClick={() => setDetailModalIssue(null)}
                  aria-label="Close report details"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>
              <div className="cp-report-modal-body">
                <div className="cp-inspector-badges" style={{ marginBottom: 12 }}>
                  <span className="cp-pill cp-pill-accent">
                    {detailModalIssue.categoryLabel}
                  </span>
                  <span className={`cp-pill ${getStatusPillClass(detailModalIssue.status)}`}>
                    {detailModalIssue.status}
                  </span>
                </div>

                <h2 className="cp-report-modal-title">{detailModalIssue.title}</h2>
                <p className="cp-report-modal-meta">
                  <MapPin size={14} strokeWidth={2} />
                  <span>{detailModalIssue.location}</span>
                  <span>·</span>
                  <Clock size={14} strokeWidth={2} />
                  <span>{detailModalIssue.reportedAgo}</span>
                </p>

                <p className="cp-report-modal-summary">{detailModalIssue.summary}</p>

                <div className="cp-kv-list" style={{ marginBottom: 18 }}>
                  <div className="cp-kv-row">
                    <span className="cp-kv-key">Citizen Reports</span>
                    <span className="cp-kv-val">
                      {detailModalIssue.isCluster
                        ? `${detailModalIssue.reportCount} neighbour reports grouped into one issue`
                        : '1 verified submission'}
                    </span>
                  </div>
                  {detailModalIssue.departmentName && (
                    <div className="cp-kv-row">
                      <span className="cp-kv-key">Assigned Department</span>
                      <span className="cp-kv-val">{detailModalIssue.departmentName}</span>
                    </div>
                  )}
                  <div className="cp-kv-row">
                    <span className="cp-kv-key">Location Privacy</span>
                    <span className="cp-kv-val">Rounded to block level</span>
                  </div>
                </div>

                <div className="cp-report-modal-actions">
                  <button
                    type="button"
                    className="cp-btn cp-btn-secondary"
                    onClick={() => setDetailModalIssue(null)}
                  >
                    Close
                  </button>
                  <Link to="/" className="cp-btn cp-btn-primary">
                    <span>Submit a New Report</span>
                    <ArrowRight size={15} strokeWidth={2} />
                  </Link>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
