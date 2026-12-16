/**
 * REST client for the centralized backend.
 *
 * Every dashboard reads and writes through here - there is no localStorage
 * "database" any more. Failures raise ApiError with a readable message so the
 * UI can show "Backend connection unavailable" instead of failing silently.
 */

import { API_BASE } from './config';
import type {
  AnonymousTrackingResponse,
  Booking,
  BookingEvent,
  CreateAnonymousBookingInput,
  CreateBookingInput,
  Driver,
  Hospital,
  Role,
  User,
} from '../types/emergency';

export class ApiError extends Error {
  status: number;
  offline: boolean;

  constructor(message: string, status = 0, offline = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.offline = offline;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
      ...init,
    });
  } catch {
    throw new ApiError(
      'Backend connection unavailable. Check that the backend is running and reachable on this network.',
      0,
      true,
    );
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let body: any = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    const detail =
      (body && typeof body === 'object' && (body.detail || body.message)) ||
      (typeof body === 'string' && body) ||
      `Request failed (HTTP ${response.status}).`;
    throw new ApiError(
      Array.isArray(detail) ? detail.map((d: any) => d.msg || d).join(', ') : String(detail),
      response.status,
    );
  }

  return body as T;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

const patch = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'PATCH', body: body === undefined ? undefined : JSON.stringify(body) });

function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const apiService = {
  // ---- meta -------------------------------------------------------------
  health: () => request<any>('/health'),
  network: () => request<{ lan_ip: string; backend_url: string; api_url: string; ws_url: string; docs_url: string }>('/network'),

  // ---- auth -------------------------------------------------------------
  login: (email: string, password?: string) =>
    post<User>('/login', password ? { email, password } : { email }),
  signup: (data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: Role;
    ambulance_number?: string;
    ambulance_type?: string;
    hospital_name?: string;
    address?: string;
    total_beds?: number;
    icu_beds?: number;
  }) => post<User>('/signup', data),
  getUser: (userId: string) => request<User>(`/users/${userId}`),

  // ---- bookings ---------------------------------------------------------
  createBooking: (data: CreateBookingInput) => post<Booking>('/bookings', data),

  createAnonymousBooking: (data: CreateAnonymousBookingInput) =>
    post<AnonymousTrackingResponse>('/bookings/anonymous', data),

  trackBooking: (trackingToken: string) =>
    request<AnonymousTrackingResponse>(`/bookings/track/${trackingToken}`),

  getBooking: (bookingId: string) => request<Booking>(`/bookings/${bookingId}`),

  getActiveBookings: (role?: Role, userId?: string) =>
    request<Booking[]>(`/bookings/active${query({ role, user_id: userId })}`),

  getBookingHistory: (role?: Role, userId?: string, limit = 50) =>
    request<Booking[]>(`/bookings/history${query({ role, user_id: userId, limit })}`),

  getBookingEvents: (bookingId: string) => request<BookingEvent[]>(`/bookings/${bookingId}/events`),

  acceptBooking: (bookingId: string, driverId: string) =>
    post<Booking>(`/bookings/${bookingId}/accept`, { driver_id: driverId }),

  rejectBooking: (bookingId: string, driverId: string) =>
    post<{ booking_id: string }>(`/bookings/${bookingId}/reject`, { driver_id: driverId }),

  updateBookingStatus: (
    bookingId: string,
    status: string,
    actor?: { role?: Role; id?: string; note?: string },
  ) =>
    post<Booking>(`/bookings/${bookingId}/status`, {
      status,
      actor_role: actor?.role,
      actor_id: actor?.id,
      note: actor?.note,
    }),

  updateHospitalState: (bookingId: string, hospitalState: string, hospitalId?: string) =>
    post<Booking>(`/bookings/${bookingId}/hospital-state`, {
      hospital_state: hospitalState,
      hospital_id: hospitalId,
    }),

  cancelBooking: (bookingId: string, actor?: { role?: Role; id?: string; reason?: string }) =>
    post<Booking>(`/bookings/${bookingId}/cancel`, {
      actor_role: actor?.role,
      actor_id: actor?.id,
      reason: actor?.reason,
    }),

  // ---- drivers ----------------------------------------------------------
  getDrivers: (status?: string) => request<Driver[]>(`/drivers${query({ status })}`),
  getDriver: (driverId: string) => request<Driver>(`/drivers/${driverId}`),
  getDriverStats: (driverId: string) =>
    request<{
      driver_id: string;
      trips_today: number;
      trips_total: number;
      avg_response_seconds: number | null;
      rating: number | null;
      status: string;
    }>(`/drivers/${driverId}/stats`),

  updateDriverStatus: (driverId: string, status: string) =>
    post<Driver>('/drivers/status', { driver_id: driverId, status }),

  updateDriverLocation: (data: {
    driver_id: string;
    booking_id?: string | null;
    latitude: number;
    longitude: number;
    accuracy?: number | null;
    speed?: number | null;
    heading?: number | null;
  }) => post<{ status: string; broadcast_to: number; driver: Driver }>('/drivers/location', data),

  // ---- hospitals --------------------------------------------------------
  getHospitals: () => request<Hospital[]>('/hospitals'),
  getHospital: (hospitalId: string) => request<Hospital>(`/hospitals/${hospitalId}`),
  getHospitalForUser: (userId: string) => request<Hospital>(`/hospitals/by-user/${userId}`),
  updateHospital: (
    hospitalId: string,
    data: { available_beds?: number; available_icu_beds?: number; emergency_ready?: boolean },
  ) => patch<Hospital>(`/hospitals/${hospitalId}`, data),

  getHospitalSummary: (hospitalId: string) =>
    request<{
      hospital: Hospital;
      active_bookings: Booking[];
      incoming_ambulances: Booking[];
      at_hospital: Booking[];
      waiting_requests: Booking[];
      counts: {
        active: number;
        incoming: number;
        at_hospital: number;
        waiting: number;
        completed_today: number;
      };
      ambulances: Driver[];
    }>(`/hospitals/${hospitalId}/summary`),
};

export default apiService;
