/**
 * The single place where the three dashboards are wired to the backend.
 *
 * Mounted once (in App), it:
 *   1. loads the current live bookings over REST,
 *   2. opens the role-scoped WebSocket,
 *   3. folds every incoming event back into the store.
 *
 * Every page then just reads the store, so nothing on screen needs a refresh.
 */

import { useCallback, useEffect, useRef } from 'react';

import apiService, { ApiError } from '../services/apiService';
import WebSocketService from '../services/wsService';
import { useStore } from '../store/useStore';
import type { Booking, LocationUpdatePayload, SocketEvent } from '../types/emergency';

/** Poll interval used as a safety net if the socket is down. */
const FALLBACK_POLL_MS = 15_000;

export function useRealtime() {
  const user = useStore((s) => s.user);
  const setConnection = useStore((s) => s.setConnection);
  const setBackendError = useStore((s) => s.setBackendError);
  const setBookings = useStore((s) => s.setBookings);
  const upsertBooking = useStore((s) => s.upsertBooking);
  const removeBooking = useStore((s) => s.removeBooking);
  const setAmbulanceLocation = useStore((s) => s.setAmbulanceLocation);
  const upsertDriver = useStore((s) => s.upsertDriver);
  const upsertHospital = useStore((s) => s.upsertHospital);
  const setDriverStatus = useStore((s) => s.setDriverStatus);
  const pushToast = useStore((s) => s.pushToast);
  const clearBookings = useStore((s) => s.clearBookings);

  const socketRef = useRef<WebSocketService | null>(null);

  /** Pull the authoritative list of live bookings from the backend. */
  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const bookings = await apiService.getActiveBookings(user.role, user.id);
      setBookings(bookings);
      setBackendError(null);
    } catch (error) {
      if (error instanceof ApiError) setBackendError(error.message);
    }
  }, [user, setBookings, setBackendError]);

  const handleEvent = useCallback(
    (event: SocketEvent) => {
      const { type, payload } = event;

      switch (type) {
        case 'connected':
          break;

        case 'booking_created': {
          const booking = payload as Booking;
          upsertBooking(booking);
          if (user?.role === 'driver') {
            pushToast({
              tone: 'warning',
              title: 'New ambulance request',
              message: `${booking.patient_name} - ${booking.emergency_type ?? 'Emergency'}`,
            });
          } else if (user?.role === 'hospital') {
            pushToast({
              tone: 'info',
              title: 'New emergency on the network',
              message: `${booking.patient_name} - ${booking.emergency_type ?? 'Emergency'}`,
            });
          }
          break;
        }

        case 'booking_taken': {
          // Another driver got there first: drop it from this driver's queue.
          const { booking_id, driver_id } = payload as { booking_id: string; driver_id: string };
          if (user?.role === 'driver' && user.id !== driver_id) removeBooking(booking_id);
          break;
        }

        case 'booking_accepted':
        case 'ambulance_assigned': {
          const booking = payload as Booking;
          upsertBooking(booking);
          if (user?.role === 'citizen' && booking.citizen_id === user.id) {
            pushToast({
              tone: 'success',
              title: 'Ambulance assigned',
              message: `${booking.ambulance_number ?? 'Ambulance'} - ${booking.driver?.driver_name ?? 'Driver'}`,
            });
          }
          if (user?.role === 'hospital' && type === 'ambulance_assigned') {
            pushToast({
              tone: 'warning',
              title: 'Ambulance incoming',
              message: `${booking.patient_name} - ${booking.ambulance_number ?? ''}`,
            });
          }
          break;
        }

        case 'ambulance_arrived':
        case 'patient_picked_up':
        case 'patient_arrived_hospital':
        case 'hospital_state_updated':
        case 'booking_status_updated': {
          const booking = payload as Booking;
          upsertBooking(booking);
          break;
        }

        case 'booking_completed':
        case 'booking_cancelled': {
          const booking = payload as Booking;
          upsertBooking(booking);
          pushToast({
            tone: type === 'booking_completed' ? 'success' : 'info',
            title: type === 'booking_completed' ? 'Trip completed' : 'Booking cancelled',
            message: booking.booking_id,
          });
          break;
        }

        case 'ambulance_location_updated': {
          const fix = payload as LocationUpdatePayload;
          setAmbulanceLocation(fix.driver_id, {
            latitude: fix.latitude,
            longitude: fix.longitude,
            speed: fix.speed ?? null,
            heading: fix.heading ?? null,
            accuracy: fix.accuracy ?? null,
            timestamp: fix.timestamp ?? null,
          });
          if (fix.booking_id) {
            // Keep the cached booking's distance/ETA in step with the new fix.
            const current = useStore.getState().bookings[fix.booking_id];
            if (current) {
              upsertBooking({
                ...current,
                distance_km: fix.distance_km ?? current.distance_km,
                hospital_distance_km: fix.hospital_distance_km ?? current.hospital_distance_km,
                eta_minutes: fix.eta_minutes ?? null,
              });
            }
          }
          break;
        }

        case 'driver_status_updated': {
          const driver = payload as any;
          upsertDriver(driver);
          if (user?.role === 'driver' && driver.driver_id === user.id) {
            setDriverStatus(driver.status);
          }
          break;
        }

        case 'hospital_updated': {
          upsertHospital(payload as any);
          break;
        }

        default:
          break;
      }
    },
    [user, upsertBooking, removeBooking, setAmbulanceLocation, upsertDriver, upsertHospital, setDriverStatus, pushToast],
  );

  // Keep the handler fresh without tearing the socket down on every render.
  const handlerRef = useRef(handleEvent);
  useEffect(() => {
    handlerRef.current = handleEvent;
  }, [handleEvent]);

  // --- socket lifecycle ---------------------------------------------------
  useEffect(() => {
    if (!user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      clearBookings();
      setConnection('offline');
      return;
    }

    void refresh();

    const socket = new WebSocketService(
      user.role,
      user.id,
      (event) => handlerRef.current(event),
      (state) => {
        setConnection(state);
        // A socket that just came back may have missed events - resync.
        if (state === 'connected') void refresh();
      },
    );
    socketRef.current = socket;
    socket.connect();

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role]);

  // --- fallback polling ---------------------------------------------------
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      if (!socketRef.current?.isOpen()) void refresh();
    }, FALLBACK_POLL_MS);
    return () => clearInterval(timer);
  }, [user, refresh]);

  // --- resync when the tab becomes visible again --------------------------
  useEffect(() => {
    if (!user) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user, refresh]);

  return { refresh };
}

export default useRealtime;
