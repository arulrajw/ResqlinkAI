"""Pydantic request/response schemas for the DT_AMBUL API."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field


# --------------------------------------------------------------------------
# Auth
# --------------------------------------------------------------------------

class LoginRequest(BaseModel):
    email: str
    # The demo accounts all use "password123". Password is optional so the
    # existing one-field login flow keeps working.
    password: Optional[str] = None


class SignupRequest(BaseModel):
    name: str
    email: str
    phone: str
    password: str
    role: Literal["citizen", "driver", "hospital"]
    ambulance_number: Optional[str] = None
    ambulance_type: Optional[str] = None
    hospital_name: Optional[str] = None
    address: Optional[str] = None
    total_beds: Optional[int] = None
    icu_beds: Optional[int] = None


class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    role: str
    phone: Optional[str] = None
    ambulance_number: Optional[str] = None
    ambulance_type: Optional[str] = None
    hospital_id: Optional[str] = None


# --------------------------------------------------------------------------
# Bookings
# --------------------------------------------------------------------------

class CreateBookingRequest(BaseModel):
    citizen_id: str
    patient_name: str
    age: Optional[int] = None
    gender: Optional[str] = None
    emergency_type: Optional[str] = None
    condition: Optional[str] = None
    cpr_required: Optional[str] = "Not Sure"
    special_requirements: List[str] = Field(default_factory=list)
    notes: Optional[str] = None
    pickup_latitude: float
    pickup_longitude: float
    pickup_address: Optional[str] = None
    hospital_id: Optional[str] = None
    number_of_patients: Optional[int] = 1


class CreateAnonymousBookingRequest(BaseModel):
    patient_name: Optional[str] = None
    mobile_number: str
    emergency_type: str
    number_of_patients: int = Field(default=1, ge=1, le=50)
    condition: str = Field(default="Critical")
    pickup_latitude: float
    pickup_longitude: float
    pickup_address: Optional[str] = None
    hospital_id: Optional[str] = None
    notes: Optional[str] = None
    cpr_required: Optional[str] = "Not Sure"
    special_requirements: List[str] = Field(default_factory=list)


class AcceptBookingRequest(BaseModel):
    driver_id: str


class BookingStatusRequest(BaseModel):
    status: str
    actor_role: Optional[str] = None
    actor_id: Optional[str] = None
    hospital_id: Optional[str] = None
    note: Optional[str] = None


class HospitalStateRequest(BaseModel):
    hospital_state: str
    hospital_id: Optional[str] = None
    note: Optional[str] = None


class CancelBookingRequest(BaseModel):
    actor_role: Optional[str] = None
    actor_id: Optional[str] = None
    reason: Optional[str] = None


# --------------------------------------------------------------------------
# Drivers
# --------------------------------------------------------------------------

class DriverStatusRequest(BaseModel):
    driver_id: str
    status: str  # AVAILABLE | BUSY | OFFLINE


class LocationUpdate(BaseModel):
    driver_id: str
    booking_id: Optional[str] = None
    latitude: float
    longitude: float
    accuracy: Optional[float] = None
    speed: Optional[float] = None
    heading: Optional[float] = None


# --------------------------------------------------------------------------
# Hospitals
# --------------------------------------------------------------------------

class HospitalUpdateRequest(BaseModel):
    available_beds: Optional[int] = None
    available_icu_beds: Optional[int] = None
    emergency_ready: Optional[bool] = None
