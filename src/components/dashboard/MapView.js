"use client";

import { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  Polyline,
  Tooltip,
} from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import { useTrackingStore, haversineDistance } from "@/store/trackingStore";
import { useToastStore } from "@/store/toastStore";
import { useThemeStore } from "@/store/themeStore";
import {
  createUserLocationIcon,
  createMechanicIcon,
  createNearbyMechanicIcon,
  createGarageIcon,
  createTargetIcon,
} from "@/lib/mapMarkers";

import L from "leaflet";

// Fix default marker icon paths for bundlers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// ─── Map updater — follows the user smoothly instead of snapping ───────────
function MapUpdater({ center }) {
  const map = useMap();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      map.setView(center, map.getZoom());
      first.current = false;
      return;
    }
    map.panTo(center, { animate: true, duration: 0.8, easeLinearity: 0.25 });
  }, [center, map]);
  return null;
}

// ─── Fit the route into view once per target ───────────────────────────────
function FitRoute({ routePath, target }) {
  const map = useMap();
  const fittedRef = useRef("");
  const key = target ? `${target.lat},${target.lng}` : "";
  useEffect(() => {
    if (!target || !routePath?.length) return;
    if (fittedRef.current === key) return;
    fittedRef.current = key;
    map.fitBounds(L.latLngBounds(routePath), {
      padding: [44, 44],
      maxZoom: 16,
      animate: true,
      duration: 0.8,
    });
  }, [key, routePath, target, map]);
  return null;
}

// ─── Map Controls overlay (zoom + my-location, grouped in one container) ─────
function MapControls() {
  const map = useMap();
  const requestGPSLocation = useTrackingStore((s) => s.requestGPSLocation);
  const gpsStatus = useTrackingStore((s) => s.gpsStatus);

  const handleZoomIn = () => map.setZoom(map.getZoom() + 1);
  const handleZoomOut = () => map.setZoom(Math.max(1, map.getZoom() - 1));
  const handleMyLocation = () => requestGPSLocation();

  const isRequesting = gpsStatus === "requesting";
  const isGranted = gpsStatus === "granted";
  const isDenied = gpsStatus === "denied";

  return (
    <div className="leaflet-bottom leaflet-right">
      <div className="leaflet-control leaflet-bar" style={{ border: "none" }}>
        <div className="zoom-controls">
          {/* Zoom In */}
          <button
            onClick={handleZoomIn}
            className="zoom-control-btn"
            aria-label="Zoom in"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
          <div className="zoom-control-divider" />
          {/* Zoom Out */}
          <button
            onClick={handleZoomOut}
            className="zoom-control-btn"
            aria-label="Zoom out"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
          <div className="zoom-control-divider" />
          {/* My Location */}
          <button
            onClick={handleMyLocation}
            disabled={isRequesting}
            className="my-location-btn"
            style={{ borderRadius: 0, border: "none" }}
            aria-label="My Location"
            title={isDenied ? "Location access denied — check browser permissions" : "Show my location"}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="3" />
              {isGranted && (<><line x1="12" y1="2" x2="12" y2="6" /><line x1="12" y1="18" x2="12" y2="22" /><line x1="2" y1="12" x2="6" y2="12" /><line x1="18" y1="12" x2="22" y2="12" /></>)}
            </svg>
            {isRequesting && <span className="my-location-spinner" />}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Map legend ─────────────────────────────────────────────────────────────
function MapLegend() {
  return (
    <div className="leaflet-bottom leaflet-left">
      <div className="leaflet-control leaflet-bar" style={{ border: "none" }}>
        <div className="map-legend">
          <span className="map-legend-title">Legend</span>
          <div className="map-legend-items">
            <span className="map-legend-item">
              <span className="legend-dot legend-dot-blue" />
              You
            </span>
            <span className="map-legend-item">
              <span className="legend-dot legend-dot-red" />
              En Route
            </span>
            <span className="map-legend-item">
              <span className="legend-dot legend-dot-green" />
              Mechanic
            </span>
            <span className="map-legend-item">
              <span className="legend-dot legend-dot-violet" />
              Garage
            </span>
            <span className="map-legend-item">
              <span className="legend-dot legend-dot-target" />
              Target
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Glass-lux popup content builder ────────────────────────────────────────
function MechanicPopupContent({ name, rating, subtitle }) {
  return (
    <div className="map-popup-glass">
      <div className="map-popup-name">{name}</div>
      {rating ? (
        <div className="map-popup-rating">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="currentColor"
            stroke="none"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          <span>{rating}</span>
        </div>
      ) : (
        <div className="map-popup-rating"><span className="map-popup-new">New</span></div>
      )}
      {subtitle && <div className="map-popup-subtitle">{subtitle}</div>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
//  Main MapView
// ═══════════════════════════════════════════════════════════════════════════

export default function MapView({ role = "customer", compact = false }) {
  const theme = useThemeStore((s) => s.theme);
  const isDark = theme === "dark";
  const userLocation = useTrackingStore((s) => s.userLocation);
  const mechanicLocation = useTrackingStore((s) => s.mechanicLocation);
  const navigationTarget = useTrackingStore((s) => s.navigationTarget);
  const nearbyMechanics = useTrackingStore((s) => s.nearbyMechanics);
  const nearbyGarages = useTrackingStore((s) => s.nearbyGarages);
  const fetchNearbyProviders = useTrackingStore((s) => s.fetchNearbyProviders);
  const requestGPSLocation = useTrackingStore((s) => s.requestGPSLocation);
  const toast = useToastStore();

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMounted(true);
      requestGPSLocation();
      fetchNearbyProviders();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchNearbyProviders, requestGPSLocation]);

  // Periodic refresh: new mechanics/garages that check in nearby appear on the
  // map within 45s even when the customer isn't moving. The store's 30s
  // sessionStorage cache + 2s debounce keep this cheap on the funnel.
  useEffect(() => {
    const interval = setInterval(() => {
      fetchNearbyProviders();
    }, 45000);
    return () => clearInterval(interval);
  }, [fetchNearbyProviders]);

  const [routePath, setRoutePath] = useState(null);
  const [routeDistance, setRouteDistance] = useState(null);

  // Route only when the origin moved meaningfully (>40m) or the target changed,
  // at most every 10s. Refetching on every GPS tick hammered the public OSRM
  // server (rate-limited → missing/wrong routes) and raced stale responses.
  const lastRouteRef = useRef({ at: 0, lat: null, lng: null, tLat: null, tLng: null });
  const routeWarnedRef = useRef(false);
  const navLat = navigationTarget?.lat;
  const navLng = navigationTarget?.lng;
  const originLat = userLocation?.[0];
  const originLng = userLocation?.[1];

  useEffect(() => {
    if (navLat == null || navLng == null || originLat == null || originLng == null) {
      setRoutePath(null);
      setRouteDistance(null);
      lastRouteRef.current = { at: 0, lat: null, lng: null, tLat: null, tLng: null };
      return;
    }
    const last = lastRouteRef.current;
    const targetChanged = last.tLat !== navLat || last.tLng !== navLng;
    if (!targetChanged && last.lat != null) {
      const movedKm = haversineDistance(last.lat, last.lng, originLat, originLng);
      if (movedKm < 0.04 || Date.now() - last.at < 10000) return;
    }
    lastRouteRef.current = { at: Date.now(), lat: originLat, lng: originLng, tLat: navLat, tLng: navLng };

    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${navLng},${navLat}?overview=full&geometries=geojson`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error(`OSRM route request failed (${res.status})`);
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          setRoutePath(data.routes[0].geometry.coordinates.map((c) => [c[1], c[0]]));
          setRouteDistance(data.routes[0].distance / 1000);
          routeWarnedRef.current = false;
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        console.error("Failed to fetch route:", err);
        // Keep the last good route on screen; warn once per outage, and let
        // the next real movement retry.
        lastRouteRef.current.at = 0;
        if (!routeWarnedRef.current) {
          routeWarnedRef.current = true;
          toast.warning("Couldn't calculate the route right now. Please try again.");
        }
      }
    })();
    return () => controller.abort();
  }, [navLat, navLng, originLat, originLng]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mounted) {
    return (
      <div className="w-full h-full rounded-2xl animate-pulse bg-surface-container-low" />
    );
  }

  const userIcon = createUserLocationIcon();
  const mechanicIcon = createMechanicIcon();
  const nearbyMechanicIcon = createNearbyMechanicIcon();
  const garageIcon = createGarageIcon();
  const targetIcon = createTargetIcon();

  const showNavigation = ["customer", "mechanic"].includes(role);

  // Invisible icon to carry the route distance tooltip at the polyline midpoint
  const distanceLabelIcon = L.divIcon({
    className: "",
    html: '<div class="route-distance-dot" />',
    iconSize: [1, 1],
    iconAnchor: [6, 6],
  });

  return (
    <div className="w-full h-full rounded-2xl overflow-hidden border border-border-subtle relative">
      <MapContainer
        center={userLocation}
        zoom={13}
        minZoom={3}
        maxZoom={19}
        style={{ height: "100%", width: "100%", zIndex: 1 }}
        zoomControl={false}
        attributionControl={false}
      >
        {/* Keyless OSM tiles. CARTO now watermarks without an API key, which
            left the map blank in the app. */}
        <TileLayer
          key={isDark ? "dark" : "light"}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          eventHandlers={{
            tileerror: (e) => console.warn("Tile failed:", e.tile?.src),
          }}
        />

        <MapUpdater center={userLocation} />

        {/* ── User Location ──────────────────────────────────────────── */}
        <Marker position={userLocation} icon={userIcon}>
          <Popup>
            <div className="map-popup-glass">
              <div className="map-popup-name">You are here</div>
              <div className="map-popup-subtitle">Current location</div>
            </div>
          </Popup>
        </Marker>

        {/* ── Tracking Mechanic (assigned & en-route) ────────────────── */}
        {mechanicLocation && (
          <Marker position={mechanicLocation} icon={mechanicIcon}>
            <Popup>
              <MechanicPopupContent
                name="Mechanic En Route"
                subtitle="Your assigned mechanic is on the way"
              />
            </Popup>
          </Marker>
        )}

        {/* ── Navigation route (customer & mechanic only) ────────────── */}
        {showNavigation && routePath && (
          <>
            {/* Casing keeps the line readable over busy streets. */}
            <Polyline
              positions={routePath}
              color={isDark ? "rgba(8,14,24,0.9)" : "rgba(255,255,255,0.95)"}
              weight={9}
              opacity={0.9}
              lineCap="round"
              lineJoin="round"
            />
            <Polyline
              positions={routePath}
              color={isDark ? "#8AB4F8" : "#1A73E8"}
              weight={5}
              opacity={0.95}
              lineCap="round"
              lineJoin="round"
            >
              <Tooltip sticky>
                <span className="text-xs font-semibold">
                  {routeDistance < 1
                    ? `${Math.round(routeDistance * 1000)} m`
                    : `${routeDistance.toFixed(1)} km`}
                </span>
              </Tooltip>
            </Polyline>
            {/* Animated direction flow, like native navigation apps. */}
            <Polyline
              className="route-flow"
              positions={routePath}
              color={isDark ? "#E8F0FE" : "#FFFFFF"}
              weight={2}
              opacity={0.85}
              lineCap="round"
            />
            <FitRoute routePath={routePath} target={navigationTarget} />

            {/* Midpoint distance label */}
            {routePath.length > 0 && routeDistance != null && (
              <Marker
                position={routePath[Math.floor(routePath.length / 2)]}
                icon={distanceLabelIcon}
                interactive={false}
              >
                <Tooltip direction="top" offset={[0, -8]} permanent>
                  <div className="route-distance-label">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M5 12h14" />
                      <path d="m12 5 7 7-7 7" />
                    </svg>
                    <span>
                      {routeDistance < 1
                        ? `${Math.round(routeDistance * 1000)} m`
                        : `${routeDistance.toFixed(1)} km`}
                    </span>
                  </div>
                </Tooltip>
              </Marker>
            )}
          </>
        )}

        {/* ── Navigation Target (customer location) ──────────────────── */}
        {showNavigation && navigationTarget && (
          <Marker
            position={[navigationTarget.lat, navigationTarget.lng]}
            icon={targetIcon}
            className="marker-target-pulse"
          >
            <Popup>
              <div className="map-popup-glass">
                <div className="map-popup-name">Customer Location</div>
                <div className="map-popup-subtitle">Drop-off point</div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* ── Clustered Nearby Providers ──────────────────────────────── */}
        {!mechanicLocation && (
          <MarkerClusterGroup
            chunkedLoading
            spiderfyOnMaxZoom
            showCoverageOnHover={false}
            maxClusterRadius={60}
          >
            {nearbyMechanics
              .filter((m) => m.location)
              .map((mechanic) => (
                <Marker
                  key={mechanic.id}
                  position={mechanic.location}
                  icon={nearbyMechanicIcon}
                >
                  <Popup>
                    <MechanicPopupContent
                      name={mechanic.name}
                      rating={mechanic.rating}
                      subtitle="Mechanic"
                    />
                  </Popup>
                </Marker>
              ))}

            {nearbyGarages
              .filter((g) => g.location)
              .map((garage) => (
                <Marker
                  key={garage.id}
                  position={garage.location}
                  icon={garageIcon}
                >
                  <Popup>
                    <MechanicPopupContent
                      name={garage.name}
                      rating={garage.rating}
                      subtitle="Garage"
                    />
                  </Popup>
                </Marker>
              ))}
          </MarkerClusterGroup>
        )}

        {/* ── Overlay controls (zoom + my-location) ────────────────────── */}
        <MapControls />
        {/* The floating window is 280×180: the legend would cover the map. */}
        {!compact && <MapLegend />}
      </MapContainer>
      {/* OSM credit as our own caption: Leaflet's control sat under the zoom
          column in this small card. Linked, so the attribution requirement is
          met without the clipped "Leaflet |" prefix. */}
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        style={{ minHeight: 0 }}
        className="absolute bottom-1 left-1/2 z-[500] inline-flex -translate-x-1/2 items-center rounded bg-[var(--surface-card)] px-1.5 py-0.5 text-[9px] leading-tight text-[var(--text-muted)]"
      >
        © OpenStreetMap
      </a>
    </div>
  );
}
