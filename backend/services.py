"""
Shared booking/driver logic used by every router.

Keeping the "build the payload, write the audit row, fan the event out" work in
one place is what makes the three dashboards stay in sync: whichever dashboard
triggers a change, the same broadcast reaches all of the others.
"""

import datetime as dt
import logging
from typing import Optional

from sqlalchemy.orm import Session

import models
from geo import eta_minutes, haversine_km
from ws_manager import make_event, manager

logger = logging.getLogger("resqlink.services")


# --------------------------------------------------------------------------
# Payload building
# --------------------------------------------------------------------------

def booking_payload(db: Session, booking: models.Booking) -> dict:
    """A booking plus its driver, hospital, live distance and ETA."""
    driver = db.get(models.Driver, booking.driver_id) if booking.driver_id else None
    hospital = db.get(models.Hospital, booking.hospital_id) if booking.hospital_id else None

    data = booking.to_dict(driver=driver, hospital=hospital)

    distance_km = None
    if driver is not None:
        distance_km = haversine_km(
            driver.latitude,
            driver.longitude,
            booking.pickup_latitude,
            booking.pickup_longitude,
        )

    data["distance_km"] = distance_km
    data["eta_minutes"] = eta_minutes(distance_km, driver.speed if driver else None)

    if hospital is not None and driver is not None:
        data["hospital_distance_km"] = haversine_km(
            driver.latitude, driver.longitude, hospital.latitude, hospital.longitude
        )
    else:
        data["hospital_distance_km"] = None

    return data


def next_booking_id(db: Session) -> str:
    """Human-readable sequential IDs, e.g. AMB-2026-0001."""
    year = dt.datetime.now().year
    prefix = f"AMB-{year}-"
    last = (
        db.query(models.Booking)
        .filter(models.Booking.booking_id.like(f"{prefix}%"))
        .order_by(models.Booking.booking_id.desc())
        .first()
    )
    sequence = 1
    if last is not None:
        try:
            sequence = int(last.booking_id.rsplit("-", 1)[1]) + 1
        except (IndexError, ValueError):
            sequence = db.query(models.Booking).count() + 1
    return f"{prefix}{sequence:04d}"


def record_event(
    db: Session,
    booking: models.Booking,
    event_type: str,
    message: str = None,
    actor_role: str = None,
    actor_id: str = None,
) -> models.BookingEvent:
    event = models.BookingEvent(
        booking_id=booking.booking_id,
        event_type=event_type,
        message=message,
        actor_role=actor_role,
        actor_id=actor_id,
    )
    db.add(event)
    return event


# --------------------------------------------------------------------------
# Broadcasting
# --------------------------------------------------------------------------

async def broadcast_booking(
    db: Session,
    booking: models.Booking,
    event_type: str,
    extra: Optional[dict] = None,
    include_all_drivers: bool = False,
) -> dict:
    """
    Push a booking event to the citizen, the assigned driver and every hospital
    dashboard. `include_all_drivers` also reaches drivers who have not been
    assigned yet - used when a new request goes out to the fleet.
    """
    payload = booking_payload(db, booking)
    if extra:
        payload.update(extra)

    event = make_event(event_type, payload)

    await manager.send_to_booking_parties(
        event,
        citizen_id=booking.citizen_id,
        driver_id=booking.driver_id,
        hospital_id=booking.hospital_id,
        tracking_token=booking.tracking_token,
    )

    if include_all_drivers:
        await manager.send_to_role("driver", event)

    logger.info("broadcast %-26s booking=%s status=%s", event_type, booking.booking_id, booking.status)
    return payload


# Booking status -> the WebSocket event name the dashboards listen for.
STATUS_EVENT_MAP = {
    "ACCEPTED": "booking_accepted",
    "EN_ROUTE": "booking_status_updated",
    "ARRIVED": "ambulance_arrived",
    "PATIENT_PICKED_UP": "patient_picked_up",
    "AT_HOSPITAL": "patient_arrived_hospital",
    "COMPLETED": "booking_completed",
    "CANCELLED": "booking_cancelled",
}


def event_name_for_status(status: str) -> str:
    return STATUS_EVENT_MAP.get(status, "booking_status_updated")


def active_bookings_query(db: Session):
    return (
        db.query(models.Booking)
        .filter(~models.Booking.status.in_(models.TERMINAL_STATUSES))
        .order_by(models.Booking.created_at.desc())
    )


def release_driver_if_free(db: Session, driver_id: str) -> Optional[models.Driver]:
    """Flip a driver back to AVAILABLE once they have no live booking left."""
    if not driver_id:
        return None
    driver = db.get(models.Driver, driver_id)
    if driver is None or driver.status == models.DRIVER_OFFLINE:
        return driver
    still_busy = (
        db.query(models.Booking)
        .filter(
            models.Booking.driver_id == driver_id,
            ~models.Booking.status.in_(models.TERMINAL_STATUSES),
        )
        .count()
    )
    driver.status = models.DRIVER_BUSY if still_busy else models.DRIVER_AVAILABLE
    return driver
