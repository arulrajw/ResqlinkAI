/**
 * Live driver GPS.
 *
 * Uses navigator.geolocation.watchPosition() and pushes each fix to the
 * centralized backend, throttled so we send at most one update every few
 * seconds (the browser fires far more often than that).
 *
 * The backend persists the fix and broadcasts it to the citizen being picked up
 * and to the hospital, which is what makes the ambulance marker move on the
 * other laptops.
 */

import { useEffect, useRef, useState } from 'react';

import apiService from '../services/apiService';
import { useStore } from '../store/useStore';
import type { GpsFix } from '../types/emergency';

/** Minimum gap between two uploads - keeps the network calm. */
const MIN_UPLOAD_INTERVAL_MS = 3000;

export interface DriverGpsResult {
  location: GpsFix | null;
  gpsActive: boolean;
  error: string | null;
  lastSentAt: number | null;
}

export function useDriverGPS(enabled: boolean, bookingId?: string | null): DriverGpsResult {
  const user = useStore((s) => s.user);
  const setMyLocation = useStore((s) => s.setMyLocation);
  const setGpsError = useStore((s) => s.setGpsError);

  const [location, setLocation] = useState<GpsFix | null>(null);
  const [gpsActive, setGpsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);

  const lastUploadRef = useRef(0);
  const bookingRef = useRef<string | null | undefined>(bookingId);
  const inFlightRef = useRef(false);

  useEffect(() => {
    bookingRef.current = bookingId;
  }, [bookingId]);

  useEffect(() => {
    if (!enabled || !user || user.role !== 'driver') {
      setGpsActive(false);
      return;
    }

    if (!('geolocation' in navigator)) {
      const message = 'Geolocation is not supported by this browser.';
      setError(message);
      setGpsError(message);
      return;
    }

    setError(null);
    setGpsError(null);

    const watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const fix: GpsFix = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
          // speed is metres/second, or null when the device cannot determine it
          speed: Number.isFinite(position.coords.speed as number) ? position.coords.speed : null,
          heading: Number.isFinite(position.coords.heading as number) ? position.coords.heading : null,
          timestamp: new Date(position.timestamp).toISOString(),
        };

        setLocation(fix);
        setMyLocation(fix);
        setGpsActive(true);
        setError(null);
        setGpsError(null);

        const now = Date.now();
        if (now - lastUploadRef.current < MIN_UPLOAD_INTERVAL_MS) return;
        if (inFlightRef.current) return;

        lastUploadRef.current = now;
        inFlightRef.current = true;
        try {
          await apiService.updateDriverLocation({
            driver_id: user.id,
            booking_id: bookingRef.current ?? null,
            latitude: fix.latitude,
            longitude: fix.longitude,
            accuracy: fix.accuracy ?? null,
            speed: fix.speed ?? null,
            heading: fix.heading ?? null,
          });
          setLastSentAt(now);
        } catch {
          // Offline: the next fix retries. The connection badge already tells
          // the driver the backend is unreachable.
        } finally {
          inFlightRef.current = false;
        }
      },
      (err) => {
        setGpsActive(false);
        let message: string;
        switch (err.code) {
          case err.PERMISSION_DENIED:
            message = 'Location permission is required for live ambulance tracking.';
            break;
          case err.POSITION_UNAVAILABLE:
            message = 'GPS position unavailable. Move to an area with better signal.';
            break;
          case err.TIMEOUT:
            message = 'GPS request timed out. Retrying...';
            break;
          default:
            message = 'Unable to access GPS.';
        }
        setError(message);
        setGpsError(message);
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      setGpsActive(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, user?.id, user?.role]);

  return { location, gpsActive, error, lastSentAt };
}

/**
 * One-shot location lookup, used by the citizen booking form.
 */
export function getCurrentLocation(): Promise<GpsFix> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? null,
          speed: null,
          heading: null,
          timestamp: new Date(position.timestamp).toISOString(),
        }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('Location permission is required for live ambulance tracking.'));
        } else {
          reject(new Error('Unable to determine your location. Pick it on the map instead.'));
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

export default useDriverGPS;
