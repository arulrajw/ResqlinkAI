/**
 * Global client state.
 *
 * This is a CACHE of backend state, not a database. The only thing persisted to
 * localStorage is the signed-in user (a session preference), so a page refresh
 * does not throw you back to the login screen. Bookings, driver positions and
 * statuses always come from the backend over REST + WebSocket.
 */

import { create } from 'zustand';
import type {
  Booking,
  ConnectionState,
  Driver,
  GpsFix,
  Hospital,
  User,
} from '../types/emergency';

const SESSION_KEY = 'resqlink_session_user';

function loadSession(): User | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function saveSession(user: User | null): void {
  try {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* private browsing / storage disabled - the app still works */
  }
}

export interface Toast {
  id: number;
  title: string;
  message?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export interface AppState {
  // --- session ---
  user: User | null;
  setUser: (user: User | null) => void;
  logout: () => void;

  // --- connectivity ---
  connection: ConnectionState;
  setConnection: (state: ConnectionState) => void;
  backendError: string | null;
  setBackendError: (message: string | null) => void;

  // --- bookings (keyed by booking_id) ---
  bookings: Record<string, Booking>;
  setBookings: (bookings: Booking[]) => void;
  upsertBooking: (booking: Booking) => void;
  removeBooking: (bookingId: string) => void;
  clearBookings: () => void;

  /** Booking the current user is focused on (their trip / their request). */
  activeBookingId: string | null;
  setActiveBookingId: (bookingId: string | null) => void;

  // --- live ambulance positions, keyed by driver_id ---
  ambulanceLocations: Record<string, GpsFix>;
  setAmbulanceLocation: (driverId: string, fix: GpsFix) => void;

  /** This driver's own GPS fix (driver dashboard only). */
  myLocation: GpsFix | null;
  setMyLocation: (fix: GpsFix | null) => void;
  gpsError: string | null;
  setGpsError: (message: string | null) => void;

  // --- reference data ---
  drivers: Record<string, Driver>;
  setDrivers: (drivers: Driver[]) => void;
  upsertDriver: (driver: Driver) => void;
  driverStatus: string;
  setDriverStatus: (status: string) => void;

  hospitals: Hospital[];
  setHospitals: (hospitals: Hospital[]) => void;
  upsertHospital: (hospital: Hospital) => void;

  // --- notifications ---
  toasts: Toast[];
  pushToast: (toast: Omit<Toast, 'id'>) => void;
  dismissToast: (id: number) => void;

  resetState: () => void;
}

let toastSeq = 0;

export const useStore = create<AppState>((set, get) => ({
  user: loadSession(),
  setUser: (user) => {
    saveSession(user);
    set({ user });
  },
  logout: () => {
    saveSession(null);
    set({
      user: null,
      bookings: {},
      activeBookingId: null,
      ambulanceLocations: {},
      myLocation: null,
      gpsError: null,
      connection: 'offline',
      backendError: null,
      toasts: [],
    });
  },

  connection: 'offline',
  setConnection: (connection) => set({ connection }),
  backendError: null,
  setBackendError: (backendError) => set({ backendError }),

  bookings: {},
  setBookings: (list) =>
    set(() => {
      const bookings: Record<string, Booking> = {};
      list.forEach((b) => {
        bookings[b.booking_id] = b;
      });
      return { bookings };
    }),
  upsertBooking: (booking) =>
    set((state) => ({
      bookings: { ...state.bookings, [booking.booking_id]: { ...state.bookings[booking.booking_id], ...booking } },
    })),
  removeBooking: (bookingId) =>
    set((state) => {
      const bookings = { ...state.bookings };
      delete bookings[bookingId];
      return {
        bookings,
        activeBookingId: state.activeBookingId === bookingId ? null : state.activeBookingId,
      };
    }),
  clearBookings: () => set({ bookings: {}, activeBookingId: null }),

  activeBookingId: null,
  setActiveBookingId: (activeBookingId) => set({ activeBookingId }),

  ambulanceLocations: {},
  setAmbulanceLocation: (driverId, fix) =>
    set((state) => ({ ambulanceLocations: { ...state.ambulanceLocations, [driverId]: fix } })),

  myLocation: null,
  setMyLocation: (myLocation) => set({ myLocation }),
  gpsError: null,
  setGpsError: (gpsError) => set({ gpsError }),

  drivers: {},
  setDrivers: (list) =>
    set(() => {
      const drivers: Record<string, Driver> = {};
      list.forEach((d) => {
        drivers[d.driver_id] = d;
      });
      return { drivers };
    }),
  upsertDriver: (driver) =>
    set((state) => ({ drivers: { ...state.drivers, [driver.driver_id]: driver } })),
  driverStatus: 'OFFLINE',
  setDriverStatus: (driverStatus) => set({ driverStatus }),

  hospitals: [],
  setHospitals: (hospitals) => set({ hospitals }),
  upsertHospital: (hospital) =>
    set((state) => ({
      hospitals: state.hospitals.some((h) => h.id === hospital.id)
        ? state.hospitals.map((h) => (h.id === hospital.id ? hospital : h))
        : [...state.hospitals, hospital],
    })),

  toasts: [],
  pushToast: (toast) => {
    toastSeq += 1;
    const id = toastSeq;
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
    setTimeout(() => get().dismissToast(id), 7000);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  resetState: () => get().logout(),
}));

// ---------------------------------------------------------------------------
// Selectors
// ---------------------------------------------------------------------------

const TERMINAL = ['COMPLETED', 'CANCELLED'];

let bookingListSource: Record<string, Booking> | null = null;
let bookingListCache: Booking[] = [];
let liveBookingsSource: Booking[] | null = null;
let liveBookingsCache: Booking[] = [];
let activeBookingSource: Record<string, Booking> | null = null;
let activeBookingIdSource: string | null = null;
let activeUserIdSource: string | null = null;
let activeUserRoleSource: User['role'] | null = null;
let activeBookingCache: Booking | null = null;
let openRequestsSource: Booking[] | null = null;
let openRequestsCache: Booking[] = [];

export function selectBookingList(state: AppState): Booking[] {
  if (state.bookings !== bookingListSource) {
    bookingListSource = state.bookings;
    bookingListCache = Object.values(state.bookings).sort((a, b) =>
      (b.created_at ?? '').localeCompare(a.created_at ?? ''),
    );
  }
  return bookingListCache;
}

export function selectLiveBookings(state: AppState): Booking[] {
  const bookingList = selectBookingList(state);
  if (bookingList !== liveBookingsSource) {
    liveBookingsSource = bookingList;
    liveBookingsCache = bookingList.filter((b) => !TERMINAL.includes(b.status));
  }
  return liveBookingsCache;
}

/** The booking this user should currently be looking at. */
export function selectActiveBooking(state: AppState): Booking | null {
  const userId = state.user?.id ?? null;
  const userRole = state.user?.role ?? null;
  if (
    state.bookings === activeBookingSource &&
    state.activeBookingId === activeBookingIdSource &&
    userId === activeUserIdSource &&
    userRole === activeUserRoleSource
  ) {
    return activeBookingCache;
  }

  activeBookingSource = state.bookings;
  activeBookingIdSource = state.activeBookingId;
  activeUserIdSource = userId;
  activeUserRoleSource = userRole;

  if (state.activeBookingId && state.bookings[state.activeBookingId]) {
    activeBookingCache = state.bookings[state.activeBookingId]!;
    return activeBookingCache;
  }
  const user = state.user;
  const live = selectLiveBookings(state);
  if (!user) {
    activeBookingCache = live[0] ?? null;
    return activeBookingCache;
  }

  if (user.role === 'citizen') activeBookingCache = live.find((b) => b.citizen_id === user.id) ?? null;
  else if (user.role === 'driver') activeBookingCache = live.find((b) => b.driver_id === user.id) ?? null;
  else activeBookingCache = live[0] ?? null;
  return activeBookingCache;
}

/** Unassigned REQUESTED bookings - the driver's incoming queue. */
export function selectOpenRequests(state: AppState): Booking[] {
  const liveBookings = selectLiveBookings(state);
  if (liveBookings !== openRequestsSource) {
    openRequestsSource = liveBookings;
    openRequestsCache = liveBookings.filter((b) => b.status === 'REQUESTED' && !b.driver_id);
  }
  return openRequestsCache;
}
