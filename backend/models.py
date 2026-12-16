"""
Persistent SQLAlchemy models for the DT_AMBUL ambulance network.

These replace the old in-memory `bookings = {}` / `drivers = {}` dictionaries.
Every booking, driver position and status change survives a backend restart.
"""

import datetime as dt

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import relationship

from database import Base


def utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc).replace(tzinfo=None)


# --------------------------------------------------------------------------
# Enumerated values (kept as plain strings so SQLite migrations stay painless)
# --------------------------------------------------------------------------

ROLE_CITIZEN = "citizen"
ROLE_DRIVER = "driver"
ROLE_HOSPITAL = "hospital"
ROLES = (ROLE_CITIZEN, ROLE_DRIVER, ROLE_HOSPITAL)

DRIVER_AVAILABLE = "AVAILABLE"
DRIVER_BUSY = "BUSY"
DRIVER_OFFLINE = "OFFLINE"
DRIVER_STATUSES = (DRIVER_AVAILABLE, DRIVER_BUSY, DRIVER_OFFLINE)

BOOKING_STATUSES = (
    "REQUESTED",
    "ACCEPTED",
    "EN_ROUTE",
    "ARRIVED",
    "PATIENT_PICKED_UP",
    "AT_HOSPITAL",
    "COMPLETED",
    "CANCELLED",
)

# Statuses that mean "this booking is finished, stop tracking it".
TERMINAL_STATUSES = ("COMPLETED", "CANCELLED")

# Hospital-side preparation states (set by the hospital dashboard).
HOSPITAL_STATES = ("PENDING", "READY", "RECEIVING_PATIENT", "PATIENT_ARRIVED", "COMPLETED")


class User(Base):
    """A citizen, driver or hospital account."""

    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    role = Column(String, index=True, nullable=False, default=ROLE_CITIZEN)
    phone = Column(String, nullable=True)
    password_hash = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    driver = relationship("Driver", back_populates="user", uselist=False)
    hospital = relationship("Hospital", back_populates="user", uselist=False)

    def to_dict(self) -> dict:
        data = {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "phone": self.phone,
        }
        if self.driver is not None:
            data["ambulance_number"] = self.driver.ambulance_number
            data["ambulance_type"] = self.driver.ambulance_type
        if self.hospital is not None:
            data["hospital_id"] = self.hospital.id
        return data


class Driver(Base):
    """An ambulance and the driver operating it, plus their live GPS fix."""

    __tablename__ = "drivers"

    driver_id = Column(String, ForeignKey("users.id"), primary_key=True, index=True)
    driver_name = Column(String, nullable=False)
    ambulance_number = Column(String, unique=True, nullable=False)
    ambulance_type = Column(String, default="Basic Life Support")
    phone = Column(String, nullable=True)
    status = Column(String, default=DRIVER_OFFLINE, index=True)

    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    accuracy = Column(Float, nullable=True)
    speed = Column(Float, nullable=True)       # metres / second, from the GPS
    heading = Column(Float, nullable=True)     # degrees from true north
    rating = Column(Float, default=4.8)
    home_hospital_id = Column(String, ForeignKey("hospitals.id"), nullable=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    user = relationship("User", back_populates="driver")

    def to_dict(self) -> dict:
        return {
            "driver_id": self.driver_id,
            "driver_name": self.driver_name,
            "ambulance_number": self.ambulance_number,
            "ambulance_type": self.ambulance_type,
            "phone": self.phone,
            "status": self.status,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "accuracy": self.accuracy,
            "speed": self.speed,
            "heading": self.heading,
            "rating": self.rating,
            "home_hospital_id": self.home_hospital_id,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class Hospital(Base):
    """A receiving hospital, its location and its bed capacity."""

    __tablename__ = "hospitals"

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id"), nullable=True)
    name = Column(String, nullable=False)
    address = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    total_beds = Column(Integer, default=0)
    available_beds = Column(Integer, default=0)
    icu_beds = Column(Integer, default=0)
    available_icu_beds = Column(Integer, default=0)
    emergency_ready = Column(Boolean, default=True)

    user = relationship("User", back_populates="hospital")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "address": self.address,
            "phone": self.phone,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "total_beds": self.total_beds,
            "available_beds": self.available_beds,
            "icu_beds": self.icu_beds,
            "available_icu_beds": self.available_icu_beds,
            "emergency_ready": self.emergency_ready,
        }


class Booking(Base):
    """One ambulance request, from REQUESTED all the way to COMPLETED."""

    __tablename__ = "bookings"

    booking_id = Column(String, primary_key=True, index=True)
    anonymous_id = Column(String, index=True, nullable=True)
    request_type = Column(String, default="authenticated", index=True)
    tracking_token = Column(String, unique=True, index=True, nullable=True)
    number_of_patients = Column(Integer, default=1)

    citizen_id = Column(String, ForeignKey("users.id"), index=True, nullable=True)
    citizen_name = Column(String, nullable=True)
    citizen_phone = Column(String, nullable=True)

    patient_name = Column(String, nullable=True, default="Emergency Patient")
    age = Column(Integer, nullable=True)
    gender = Column(String, nullable=True)
    emergency_type = Column(String, nullable=True)
    condition = Column(String, nullable=True)
    cpr_required = Column(String, default="Not Sure")
    special_requirements = Column(Text, default="")  # comma separated
    notes = Column(Text, nullable=True)

    pickup_latitude = Column(Float, nullable=False)
    pickup_longitude = Column(Float, nullable=False)
    pickup_address = Column(String, nullable=True)

    driver_id = Column(String, ForeignKey("drivers.driver_id"), nullable=True, index=True)
    ambulance_number = Column(String, nullable=True)
    hospital_id = Column(String, ForeignKey("hospitals.id"), nullable=True, index=True)

    status = Column(String, default="REQUESTED", index=True)
    hospital_state = Column(String, default="PENDING")

    accepted_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    events = relationship(
        "BookingEvent",
        back_populates="booking",
        cascade="all, delete-orphan",
        order_by="BookingEvent.created_at",
    )

    def to_dict(self, driver=None, hospital=None) -> dict:
        data = {
            "booking_id": self.booking_id,
            # `id` kept as an alias so older frontend code reading booking.id
            # keeps working.
            "id": self.booking_id,
            "anonymous_id": self.anonymous_id,
            "request_type": self.request_type or "authenticated",
            "tracking_token": self.tracking_token,
            "number_of_patients": self.number_of_patients or 1,
            "citizen_id": self.citizen_id,
            "citizen_name": self.citizen_name,
            "citizen_phone": self.citizen_phone,
            "contact_phone": self.citizen_phone,
            "patient_name": self.patient_name or "Emergency Patient",
            "age": self.age,
            "gender": self.gender,
            "emergency_type": self.emergency_type,
            "condition": self.condition,
            "cpr_required": self.cpr_required,
            "special_requirements": [
                s for s in (self.special_requirements or "").split(",") if s
            ],
            "notes": self.notes,
            "pickup_latitude": self.pickup_latitude,
            "pickup_longitude": self.pickup_longitude,
            "pickup_address": self.pickup_address,
            "driver_id": self.driver_id,
            "ambulance_number": self.ambulance_number,
            "hospital_id": self.hospital_id,
            "status": self.status,
            "hospital_state": self.hospital_state,
            "accepted_at": self.accepted_at.isoformat() if self.accepted_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        data["driver"] = driver.to_dict() if driver is not None else None
        data["hospital"] = hospital.to_dict() if hospital is not None else None
        return data


class BookingEvent(Base):
    """An append-only audit trail of everything that happened to a booking."""

    __tablename__ = "booking_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    booking_id = Column(String, ForeignKey("bookings.booking_id"), index=True)
    event_type = Column(String, nullable=False)
    actor_role = Column(String, nullable=True)
    actor_id = Column(String, nullable=True)
    message = Column(String, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    booking = relationship("Booking", back_populates="events")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "booking_id": self.booking_id,
            "event_type": self.event_type,
            "actor_role": self.actor_role,
            "actor_id": self.actor_id,
            "message": self.message,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class LocationPing(Base):
    """History of driver GPS fixes, used for trip replay and diagnostics."""

    __tablename__ = "location_pings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    driver_id = Column(String, index=True)
    booking_id = Column(String, nullable=True, index=True)
    latitude = Column(Float)
    longitude = Column(Float)
    speed = Column(Float, nullable=True)
    heading = Column(Float, nullable=True)
    accuracy = Column(Float, nullable=True)
    created_at = Column(DateTime, default=utcnow)
