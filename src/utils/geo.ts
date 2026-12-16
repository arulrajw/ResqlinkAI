/** Distance, ETA and formatting helpers shared by all three dashboards. */

import type { Coordinates } from '../types/emergency';

const EARTH_RADIUS_KM = 6371.0088;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in km, or null when a coordinate is missing. */
export function haversineKm(
  lat1?: number | null,
  lon1?: number | null,
  lat2?: number | null,
  lon2?: number | null,
): number | null {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lon2 - lon1);
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLambda / 2) ** 2;
  return Number((2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))).toFixed(3));
}

export function distanceBetween(a?: Coordinates | null, b?: Coordinates | null): number | null {
  return haversineKm(a?.latitude, a?.longitude, b?.latitude, b?.longitude);
}

/** "4.2 km" / "380 m" / "--" */
export function formatDistance(km?: number | null): string {
  if (km == null || Number.isNaN(km)) return '--';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

/**
 * Minutes to cover `km` at the driver's live GPS speed (metres per second).
 *
 * Returns null when there is no usable speed reading, so the UI can honestly
 * print "ETA unavailable" instead of showing an invented number.
 */
export function etaMinutes(km?: number | null, speedMps?: number | null): number | null {
  if (km == null || speedMps == null) return null;
  const kmh = speedMps * 3.6;
  if (!Number.isFinite(kmh) || kmh < 3) return null;
  return Math.max(1, Math.round((km / kmh) * 60));
}

export function formatEta(minutes?: number | null): string {
  if (minutes == null) return 'ETA unavailable';
  return `${minutes} min`;
}

/** km/h from a GPS speed in m/s. */
export function formatSpeed(speedMps?: number | null): string {
  if (speedMps == null) return '--';
  return `${Math.round(speedMps * 3.6)} km/h`;
}

export function formatCoords(lat?: number | null, lng?: number | null): string {
  if (lat == null || lng == null) return 'Location unavailable';
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function formatTime(iso?: string | null): string {
  if (!iso) return '--';
  const date = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '--';
  const date = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' });
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return '--';
  const date = new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (Number.isNaN(seconds)) return '--';
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
  return formatDate(iso);
}

/** Human label for a booking status, used on every dashboard. */
export const STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Searching for ambulance',
  ACCEPTED: 'Ambulance assigned',
  EN_ROUTE: 'Ambulance on the way',
  ARRIVED: 'Ambulance arrived at pickup',
  PATIENT_PICKED_UP: 'Patient on board',
  AT_HOSPITAL: 'Arrived at hospital',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const HOSPITAL_STATE_LABELS: Record<string, string> = {
  PENDING: 'Awaiting preparation',
  READY: 'Emergency bay ready',
  RECEIVING_PATIENT: 'Receiving patient',
  PATIENT_ARRIVED: 'Patient arrived',
  COMPLETED: 'Handover complete',
};

export function statusLabel(status?: string | null): string {
  if (!status) return 'Unknown';
  return STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
}

/** Colour used for pills and map polylines per status. */
export function statusColor(status?: string | null): string {
  switch (status) {
    case 'REQUESTED':
      return '#f59e0b';
    case 'ACCEPTED':
    case 'EN_ROUTE':
      return '#2563eb';
    case 'ARRIVED':
    case 'PATIENT_PICKED_UP':
      return '#7c3aed';
    case 'AT_HOSPITAL':
      return '#0891b2';
    case 'COMPLETED':
      return '#10b981';
    case 'CANCELLED':
      return '#6b7280';
    default:
      return '#ef3035';
  }
}
