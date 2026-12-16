/**
 * The one 2D Leaflet + OpenStreetMap component used by all three dashboards.
 *
 * Markers:
 *    citizen / pickup   -> red pin
 *    ambulance          -> green circle with an ambulance glyph (rotates to heading)
 *    hospital           -> blue square with a cross
 *
 * The ambulance marker is driven by props, so when a location event arrives the
 * marker moves on its own - no page refresh, no remount of the map.
 */

import { useEffect, useMemo, useRef } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import type { Coordinates } from '../types/emergency';

export interface LiveMapProps {
  /** Patient pickup / citizen location. */
  pickup?: (Coordinates & { label?: string }) | null;
  /** Current ambulance position. */
  ambulance?: (Coordinates & { label?: string; heading?: number | null }) | null;
  /** Receiving hospital. */
  hospital?: (Coordinates & { label?: string }) | null;
  /** Other ambulances to show (hospital fleet view). */
  fleet?: Array<Coordinates & { label?: string; id: string }>;
  height?: number | string;
  /** Draw the ambulance -> pickup line. */
  showPickupRoute?: boolean;
  /** Draw the ambulance -> hospital line (after the patient is on board). */
  showHospitalRoute?: boolean;
  routeColor?: string;
  /** Re-fit the viewport whenever the points move. */
  autoFit?: boolean;
  className?: string;
}

const FALLBACK_CENTER: [number, number] = [10.6589, 77.0085]; // Pollachi

const pickupIcon = L.divIcon({
  className: '',
  html: `
    <div style="
      width:36px;height:36px;background:#ef3035;border-radius:50% 50% 50% 0;
      transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;
      border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.35);">
      <span style="transform:rotate(45deg);font-size:16px;line-height:1;">📍</span>
    </div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  popupAnchor: [0, -34],
});

const hospitalIcon = L.divIcon({
  className: '',
  html: `
    <div style="
      width:38px;height:38px;background:#1d4ed8;border-radius:10px;
      display:flex;align-items:center;justify-content:center;
      border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.35);
      color:#fff;font-size:20px;font-weight:700;line-height:1;">🏥</div>`,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
  popupAnchor: [0, -20],
});

function ambulanceIcon(heading?: number | null, dimmed = false): L.DivIcon {
  const rotation = heading == null ? 0 : heading;
  return L.divIcon({
    className: '',
    html: `
      <div style="
        width:40px;height:40px;background:${dimmed ? '#94a3b8' : '#10b981'};border-radius:50%;
        display:flex;align-items:center;justify-content:center;
        border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.35);
        transform:rotate(${rotation}deg);transition:transform .4s ease;">
        <span style="transform:rotate(${-rotation}deg);font-size:19px;line-height:1;">🚑</span>
      </div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -22],
  });
}

/** Keeps every relevant marker inside the viewport as things move. */
function FitBounds({ points, enabled }: { points: Array<[number, number]>; enabled: boolean }) {
  const map = useMap();
  const signature = points.map((p) => p.join(',')).join('|');
  const previous = useRef('');

  useEffect(() => {
    if (!enabled || points.length === 0) return;
    if (signature === previous.current) return;
    previous.current = signature;

    if (points.length === 1) {
      map.setView(points[0]!, Math.max(map.getZoom(), 15), { animate: true });
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [45, 45], maxZoom: 16, animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, enabled]);

  return null;
}

/** Leaflet mis-measures itself inside flex/hidden containers; nudge it. */
function InvalidateOnMount() {
  const map = useMap();
  useEffect(() => {
    const fix = () => map.invalidateSize();
    const timer = setTimeout(fix, 250);
    window.addEventListener('resize', fix);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', fix);
    };
  }, [map]);
  return null;
}

export default function LiveMap({
  pickup,
  ambulance,
  hospital,
  fleet = [],
  height = 380,
  showPickupRoute = true,
  showHospitalRoute = false,
  routeColor = '#ef3035',
  autoFit = true,
  className,
}: LiveMapProps) {
  const points = useMemo(() => {
    const result: Array<[number, number]> = [];
    if (pickup) result.push([pickup.latitude, pickup.longitude]);
    if (ambulance) result.push([ambulance.latitude, ambulance.longitude]);
    if (hospital?.latitude != null && hospital?.longitude != null) {
      result.push([hospital.latitude, hospital.longitude]);
    }
    fleet.forEach((f) => result.push([f.latitude, f.longitude]));
    return result;
  }, [pickup, ambulance, hospital, fleet]);

  const center = points[0] ?? FALLBACK_CENTER;

  return (
    <div
      className={className}
      style={{ width: '100%', height, borderRadius: 16, overflow: 'hidden', position: 'relative', zIndex: 0 }}
    >
      <MapContainer center={center} zoom={14} style={{ width: '100%', height: '100%' }} scrollWheelZoom>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {pickup && (
          <Marker position={[pickup.latitude, pickup.longitude]} icon={pickupIcon}>
            <Popup>{pickup.label ?? 'Patient pickup location'}</Popup>
          </Marker>
        )}

        {ambulance && (
          <Marker
            position={[ambulance.latitude, ambulance.longitude]}
            icon={ambulanceIcon(ambulance.heading)}
          >
            <Popup>{ambulance.label ?? 'Ambulance'}</Popup>
          </Marker>
        )}

        {hospital?.latitude != null && hospital?.longitude != null && (
          <Marker position={[hospital.latitude, hospital.longitude]} icon={hospitalIcon}>
            <Popup>{hospital.label ?? 'Hospital'}</Popup>
          </Marker>
        )}

        {fleet.map((unit) => (
          <Marker
            key={unit.id}
            position={[unit.latitude, unit.longitude]}
            icon={ambulanceIcon(null, true)}
          >
            <Popup>{unit.label ?? unit.id}</Popup>
          </Marker>
        ))}

        {showPickupRoute && pickup && ambulance && (
          <Polyline
            positions={[
              [ambulance.latitude, ambulance.longitude],
              [pickup.latitude, pickup.longitude],
            ]}
            pathOptions={{ color: routeColor, weight: 4, dashArray: '8 10' }}
          />
        )}

        {showHospitalRoute && ambulance && hospital?.latitude != null && hospital?.longitude != null && (
          <Polyline
            positions={[
              [ambulance.latitude, ambulance.longitude],
              [hospital.latitude, hospital.longitude],
            ]}
            pathOptions={{ color: '#1d4ed8', weight: 4, dashArray: '8 10' }}
          />
        )}

        <FitBounds points={points} enabled={autoFit} />
        <InvalidateOnMount />
      </MapContainer>
    </div>
  );
}
