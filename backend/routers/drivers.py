"""Driver availability and live GPS ingestion."""

import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import models
import schemas
import services
from database import get_db
from geo import eta_minutes, haversine_km
from ws_manager import make_event, manager

logger = logging.getLogger("resqlink.drivers")

router = APIRouter(prefix="/api/drivers", tags=["Drivers"])


@router.get("")
def list_drivers(status: Optional[str] = Query(None), db: Session = Depends(get_db)):
    query = db.query(models.Driver)
    if status:
        query = query.filter(models.Driver.status == status.upper())
    return [d.to_dict() for d in query.all()]


@router.get("/{driver_id}")
def get_driver(driver_id: str, db: Session = Depends(get_db)):
    driver = db.get(models.Driver, driver_id)
    if driver is None:
        raise HTTPException(status_code=404, detail="Driver not found.")
    return driver.to_dict()


@router.post("/status")
async def update_driver_status(
    body: Optional[schemas.DriverStatusRequest] = None,
    driver_id: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Go online (AVAILABLE) / offline (OFFLINE). BUSY is set automatically."""
    resolved_id = (body.driver_id if body else None) or driver_id
    resolved_status = ((body.status if body else None) or status or "").upper()

    if not resolved_id:
        raise HTTPException(status_code=422, detail="driver_id is required.")
    if resolved_status not in models.DRIVER_STATUSES:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown status '{resolved_status}'. Valid: {', '.join(models.DRIVER_STATUSES)}.",
        )

    driver = db.get(models.Driver, resolved_id)
    if driver is None:
        raise HTTPException(status_code=404, detail="Driver not found.")

    # A driver mid-trip stays BUSY even if they toggle "online".
    has_live_trip = (
        db.query(models.Booking)
        .filter(
            models.Booking.driver_id == driver.driver_id,
            ~models.Booking.status.in_(models.TERMINAL_STATUSES),
        )
        .count()
        > 0
    )
    driver.status = models.DRIVER_BUSY if (has_live_trip and resolved_status != models.DRIVER_OFFLINE) else resolved_status

    db.commit()
    db.refresh(driver)

    await manager.broadcast(make_event("driver_status_updated", driver.to_dict()))
    logger.info("driver %s -> %s", driver.driver_id, driver.status)
    return driver.to_dict()


@router.post("/location")
async def update_driver_location(loc: schemas.LocationUpdate, db: Session = Depends(get_db)):
    """
    Live GPS fix from the driver's browser (watchPosition), throttled client-side
    to one update every few seconds.

    The fix is persisted, then pushed to the citizen being picked up, the
    receiving hospital and the driver's own dashboard.
    """
    driver = db.get(models.Driver, loc.driver_id)
    if driver is None:
        raise HTTPException(status_code=404, detail="Driver not found.")

    driver.latitude = loc.latitude
    driver.longitude = loc.longitude
    driver.accuracy = loc.accuracy
    driver.speed = loc.speed
    driver.heading = loc.heading
    driver.updated_at = models.utcnow()

    db.add(
        models.LocationPing(
            driver_id=driver.driver_id,
            booking_id=loc.booking_id,
            latitude=loc.latitude,
            longitude=loc.longitude,
            speed=loc.speed,
            heading=loc.heading,
            accuracy=loc.accuracy,
        )
    )

    # Every live booking this driver is carrying (normally one).
    live_bookings = (
        db.query(models.Booking)
        .filter(
            models.Booking.driver_id == driver.driver_id,
            ~models.Booking.status.in_(models.TERMINAL_STATUSES),
        )
        .all()
    )
    db.commit()
    db.refresh(driver)

    base = {
        "driver_id": driver.driver_id,
        "driver_name": driver.driver_name,
        "ambulance_number": driver.ambulance_number,
        "latitude": driver.latitude,
        "longitude": driver.longitude,
        "speed": driver.speed,
        "heading": driver.heading,
        "accuracy": driver.accuracy,
        "timestamp": driver.updated_at.isoformat() if driver.updated_at else None,
    }

    if not live_bookings:
        # No trip yet: hospitals still want to see the fleet moving.
        await manager.send_to_role("hospital", make_event("ambulance_location_updated", {**base, "booking_id": None}))
        await manager.send_to_user("driver", driver.driver_id, make_event("ambulance_location_updated", {**base, "booking_id": None}))
        return {"status": "ok", "broadcast_to": 0, "driver": driver.to_dict()}

    for booking in live_bookings:
        distance_km = haversine_km(
            driver.latitude, driver.longitude, booking.pickup_latitude, booking.pickup_longitude
        )
        hospital = db.get(models.Hospital, booking.hospital_id) if booking.hospital_id else None
        hospital_distance = (
            haversine_km(driver.latitude, driver.longitude, hospital.latitude, hospital.longitude)
            if hospital is not None
            else None
        )
        # Once the patient is aboard, the relevant leg is ambulance -> hospital.
        heading_to_hospital = booking.status in ("PATIENT_PICKED_UP", "AT_HOSPITAL")
        active_distance = hospital_distance if heading_to_hospital else distance_km

        payload = {
            **base,
            "booking_id": booking.booking_id,
            "booking_status": booking.status,
            "distance_km": distance_km,
            "hospital_distance_km": hospital_distance,
            "eta_minutes": eta_minutes(active_distance, driver.speed),
        }
        event = make_event("ambulance_location_updated", payload)

        await manager.send_to_booking_parties(
            event,
            citizen_id=booking.citizen_id,
            driver_id=booking.driver_id,
            hospital_id=booking.hospital_id,
            tracking_token=booking.tracking_token,
        )

    return {"status": "ok", "broadcast_to": len(live_bookings), "driver": driver.to_dict()}


@router.get("/{driver_id}/stats")
def driver_stats(driver_id: str, db: Session = Depends(get_db)):
    """Real counters for the driver dashboard - no invented numbers."""
    driver = db.get(models.Driver, driver_id)
    if driver is None:
        raise HTTPException(status_code=404, detail="Driver not found.")

    completed = (
        db.query(models.Booking)
        .filter(models.Booking.driver_id == driver_id, models.Booking.status == "COMPLETED")
        .all()
    )
    today = models.utcnow().date()
    trips_today = [b for b in completed if b.completed_at and b.completed_at.date() == today]

    response_times = [
        (b.accepted_at - b.created_at).total_seconds()
        for b in completed
        if b.accepted_at and b.created_at
    ]
    avg_response = int(sum(response_times) / len(response_times)) if response_times else None

    return {
        "driver_id": driver_id,
        "trips_today": len(trips_today),
        "trips_total": len(completed),
        "avg_response_seconds": avg_response,
        "rating": driver.rating,
        "status": driver.status,
    }
