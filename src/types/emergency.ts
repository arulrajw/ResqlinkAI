/** Shared types for the ambulance network. These mirror the backend schemas. */

export type Role = 'citizen' | 'driver' | 'hospital';

export type BookingStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'EN_ROUTE'
  | 'ARRIVED'
  | 'PATIENT_PICKED_UP'
  | 'AT_HOSPITAL'
  | 'COMPLETED'
  | 'CANCELLED';

export type HospitalState =
  | 'PENDING'
  | 'READY'
  | 'RECEIVING_PATIENT'
  | 'PATIENT_ARRIVED'
  | 'COMPLETED';

export type DriverStatus = 'AVAILABLE' | 'BUSY' | 'OFFLINE';

export type ConnectionState = 'connected' | 'reconnecting' | 'offline';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  ambulance_number?: string | null;
  ambulance_type?: string | null;
  hospital_id?: string | null;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface GpsFix extends Coordinates {
  accuracy?: number | null;
  speed?: number | null;   // metres per second, straight from the GPS
  heading?: number | null; // degrees from true north
  timestamp?: string | null;
}

export interface Driver {
  driver_id: string;
  driver_name: string;
  ambulance_number: string;
  ambulance_type?: string | null;
  phone?: string | null;
  status: DriverStatus;
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
  speed?: number | null;
  heading?: number | null;
  rating?: number | null;
  home_hospital_id?: string | null;
  updated_at?: string | null;
}

export interface Hospital {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  total_beds: number;
  available_beds: number;
  icu_beds: number;
  available_icu_beds: number;
  emergency_ready: boolean;
}

export interface Booking {
  booking_id: string;
  /** Alias of booking_id kept for compatibility. */
  id: string;
  anonymous_id?: string | null;
  request_type?: 'anonymous' | 'authenticated';
  tracking_token?: string | null;
  number_of_patients?: number | null;
  citizen_id?: string | null;
  citizen_name?: string | null;
  citizen_phone?: string | null;
  contact_phone?: string | null;
  patient_name: string;
  age?: number | null;
  gender?: string | null;
  emergency_type?: string | null;
  condition?: string | null;
  cpr_required?: string | null;
  special_requirements: string[];
  notes?: string | null;
  pickup_latitude: number;
  pickup_longitude: number;
  pickup_address?: string | null;
  driver_id?: string | null;
  ambulance_number?: string | null;
  hospital_id?: string | null;
  status: BookingStatus;
  hospital_state: HospitalState;
  accepted_at?: string | null;
  completed_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  driver?: Driver | null;
  hospital?: Hospital | null;
  distance_km?: number | null;
  hospital_distance_km?: number | null;
  eta_minutes?: number | null;
  tracking_url?: string | null;
}

export interface BookingEvent {
  id: number;
  booking_id: string;
  event_type: string;
  actor_role?: string | null;
  actor_id?: string | null;
  message?: string | null;
  created_at?: string | null;
}

export interface LocationUpdatePayload extends GpsFix {
  booking_id?: string | null;
  driver_id: string;
  driver_name?: string;
  ambulance_number?: string;
  booking_status?: BookingStatus;
  distance_km?: number | null;
  hospital_distance_km?: number | null;
  eta_minutes?: number | null;
}

export interface SocketEvent<T = any> {
  type: string;
  payload: T;
  timestamp: string;
}

export interface CreateBookingInput {
  citizen_id: string;
  patient_name: string;
  age?: number | null;
  gender?: string | null;
  emergency_type?: string | null;
  condition?: string | null;
  cpr_required?: string | null;
  special_requirements?: string[];
  notes?: string | null;
  pickup_latitude: number;
  pickup_longitude: number;
  pickup_address?: string | null;
  hospital_id?: string | null;
  number_of_patients?: number;
}

export interface CreateAnonymousBookingInput {
  patient_name?: string | null;
  mobile_number: string;
  emergency_type: string;
  number_of_patients?: number;
  condition?: string;
  pickup_latitude: number;
  pickup_longitude: number;
  pickup_address?: string | null;
  hospital_id?: string | null;
  notes?: string | null;
  cpr_required?: string | null;
  special_requirements?: string[];
}

export interface AnonymousTrackingResponse extends Booking {
  tracking_url?: string | null;
}
