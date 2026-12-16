"""
Ambulance booking lifecycle.

REQUESTED -> ACCEPTED -> EN_ROUTE -> ARRIVED -> PATIENT_PICKED_UP
          -> AT_HOSPITAL -> COMPLETED      (or CANCELLED at any point)

Every transition is persisted first, then broadcast over WebSocket so the
citizen, driver and hospital dashboards update without a refresh.
"""

import datetime as dt
import logging
import re
import secrets
import uuid
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

import models
import schemas
import services
from database import get_db
from ws_manager import make_event, manager

logger = logging.getLogger("resqlink.bookings")

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])


def _clean_phone(phone: str) -> str:
    cleaned = re.sub(r"[^\d+]", "", (phone or "").strip())
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 10 or len(digits) > 15:
        raise HTTPException(
            status_code=422,
            detail="Please provide a valid mobile number with at least 10 digits.",
        )
    return cleaned


def _get_booking(db: Session, booking_id: str) -> models.Booking:
    booking = db.get(models.Booking, booking_id)
    if booking is None:
        booking = db.query(models.Booking).filter(models.Booking.tracking_token == booking_id).first()
    if booking is None:
        raise HTTPException(status_code=404, detail=f"Booking {booking_id} not found.")
    return booking


# --------------------------------------------------------------------------
# Create
# --------------------------------------------------------------------------

@router.post("", status_code=201)
async def create_booking(req: schemas.CreateBookingRequest, db: Session = Depends(get_db)):
    citizen = db.get(models.User, req.citizen_id)
    if citizen is None:
        raise HTTPException(status_code=404, detail="Citizen account not found. Please log in again.")

    # Default to the single seeded hospital so the hospital dashboard always has
    # a receiving facility to show.
    hospital_id = req.hospital_id
    if not hospital_id:
        hospital = db.query(models.Hospital).first()
        hospital_id = hospital.id if hospital else None

    tracking_token = f"trk_{secrets.token_urlsafe(16)}"

    booking = models.Booking(
        booking_id=services.next_booking_id(db),
        request_type="authenticated",
        tracking_token=tracking_token,
        number_of_patients=req.number_of_patients or 1,
        citizen_id=citizen.id,
        citizen_name=citizen.name,
        citizen_phone=citizen.phone,
        patient_name=req.patient_name,
        age=req.age,
        gender=req.gender,
        emergency_type=req.emergency_type,
        condition=req.condition,
        cpr_required=req.cpr_required,
        special_requirements=",".join(req.special_requirements or []),
        notes=req.notes,
        pickup_latitude=req.pickup_latitude,
        pickup_longitude=req.pickup_longitude,
        pickup_address=req.pickup_address,
        hospital_id=hospital_id,
        status="REQUESTED",
        hospital_state="PENDING",
    )
    db.add(booking)
    services.record_event(
        db, booking, "booking_created",
        message=f"{citizen.name} requested an ambulance.",
        actor_role="citizen", actor_id=citizen.id,
    )
    db.commit()
    db.refresh(booking)

    # Notify every driver dashboard (they filter on their own status) and every
    # hospital dashboard.
    await services.broadcast_booking(db, booking, "booking_created", include_all_drivers=True)

    payload = services.booking_payload(db, booking)
    payload["tracking_url"] = f"/track/{tracking_token}"
    return payload


@router.post("/anonymous", status_code=201)
async def create_anonymous_booking(req: schemas.CreateAnonymousBookingRequest, db: Session = Depends(get_db)):
    """
    Emergency ambulance request without registration, login or account creation.
    Validates phone, coordinates and emergency details. Prevents duplicate submissions.
    """
    cleaned_phone = _clean_phone(req.mobile_number)

    if not (-90.0 <= req.pickup_latitude <= 90.0) or not (-180.0 <= req.pickup_longitude <= 180.0):
        raise HTTPException(status_code=422, detail="Valid latitude (-90 to 90) and longitude (-180 to 180) are required.")

    if req.pickup_latitude == 0.0 and req.pickup_longitude == 0.0:
        raise HTTPException(status_code=422, detail="Pickup coordinates cannot be (0, 0). Please specify a location.")

    emergency_type = (req.emergency_type or "").strip()
    if not emergency_type:
        raise HTTPException(status_code=422, detail="Emergency type is required.")

    # Deduplicate rapid repeated clicks from the same mobile number within 25 seconds
    recent_cutoff = models.utcnow() - dt.timedelta(seconds=25)
    recent = (
        db.query(models.Booking)
        .filter(
            models.Booking.citizen_phone == cleaned_phone,
            models.Booking.status.in_(("REQUESTED", "ACCEPTED")),
            models.Booking.created_at >= recent_cutoff,
        )
        .first()
    )
    if recent:
        logger.info("Prevented duplicate submission; returning existing booking %s", recent.booking_id)
        payload = services.booking_payload(db, recent)
        payload["tracking_url"] = f"/track/{recent.tracking_token}"
        return payload

    hospital_id = req.hospital_id
    if not hospital_id:
        hospital = db.query(models.Hospital).first()
        hospital_id = hospital.id if hospital else None

    booking_id = services.next_booking_id(db)
    anonymous_id = f"anon_{uuid.uuid4().hex[:12]}"
    tracking_token = f"trk_{secrets.token_urlsafe(16)}"

    patient_name = (req.patient_name or "").strip() or "Emergency Patient"
    pickup_address = (req.pickup_address or "").strip() or f"{req.pickup_latitude:.4f}, {req.pickup_longitude:.4f}"

    booking = models.Booking(
        booking_id=booking_id,
        anonymous_id=anonymous_id,
        request_type="anonymous",
        tracking_token=tracking_token,
        number_of_patients=max(1, req.number_of_patients),
        citizen_id=None,  # No user account required
        citizen_name="Anonymous Citizen",
        citizen_phone=cleaned_phone,
        patient_name=patient_name,
        emergency_type=emergency_type,
        condition=req.condition or "Critical",
        cpr_required=req.cpr_required or "Not Sure",
        special_requirements=",".join(req.special_requirements or []),
        notes=req.notes,
        pickup_latitude=req.pickup_latitude,
        pickup_longitude=req.pickup_longitude,
        pickup_address=pickup_address,
        hospital_id=hospital_id,
        status="REQUESTED",
        hospital_state="PENDING",
    )
    db.add(booking)
    services.record_event(
        db,
        booking,
        "anonymous_booking_created",
        message=f"Anonymous emergency ambulance request submitted (Contact: {cleaned_phone}, Type: {emergency_type}).",
        actor_role="anonymous",
        actor_id=anonymous_id,
    )
    db.commit()
    db.refresh(booking)

    # Broadcast to all available drivers and hospital dashboards immediately
    await services.broadcast_booking(db, booking, "booking_created", include_all_drivers=True)

    payload = services.booking_payload(db, booking)
    payload["tracking_url"] = f"/track/{tracking_token}"
    return payload


@router.get("/track/{tracking_token}")
def get_booking_by_tracking_token(tracking_token: str, db: Session = Depends(get_db)):
    """
    Secure public tracking for anonymous users.
    Accessible only via unique unpredictable tracking token (or booking ID fallback).
    Never exposes passwords, authentication tokens or other users' data.
    """
    booking = (
        db.query(models.Booking)
        .filter(
            (models.Booking.tracking_token == tracking_token)
            | (models.Booking.booking_id == tracking_token)
        )
        .first()
    )
    if booking is None:
        raise HTTPException(
            status_code=404,
            detail="Emergency booking not found for this tracking code.",
        )

    payload = services.booking_payload(db, booking)
    payload["tracking_url"] = f"/track/{booking.tracking_token}"
    return payload


# --------------------------------------------------------------------------
# Read
# --------------------------------------------------------------------------

@router.get("/active")
def list_active_bookings(
    role: Optional[str] = Query(None, description="citizen | driver | hospital"),
    user_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """
    Bookings that have not finished yet, scoped to whoever is asking.

    citizen  -> their own bookings
    driver   -> bookings assigned to them, plus unassigned REQUESTED ones
    hospital -> everything currently live on the network
    """
    query = services.active_bookings_query(db)

    if role == "citizen" and user_id:
        query = query.filter(models.Booking.citizen_id == user_id)
    elif role == "driver" and user_id:
        query = query.filter(
            (models.Booking.driver_id == user_id)
            | ((models.Booking.driver_id.is_(None)) & (models.Booking.status == "REQUESTED"))
        )
    elif role == "hospital" and user_id:
        hospital = db.query(models.Hospital).filter(models.Hospital.user_id == user_id).first()
        if hospital is not None:
            query = query.filter(
                (models.Booking.hospital_id == hospital.id) | (models.Booking.hospital_id.is_(None))
            )

    return [services.booking_payload(db, b) for b in query.all()]


@router.get("/history")
def list_booking_history(
    role: Optional[str] = Query(None),
    user_id: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Completed and cancelled bookings, newest first."""
    query = db.query(models.Booking).filter(models.Booking.status.in_(models.TERMINAL_STATUSES))

    if role == "citizen" and user_id:
        query = query.filter(models.Booking.citizen_id == user_id)
    elif role == "driver" and user_id:
        query = query.filter(models.Booking.driver_id == user_id)

    rows = query.order_by(models.Booking.created_at.desc()).limit(limit).all()
    return [services.booking_payload(db, b) for b in rows]


@router.get("/{booking_id}")
def get_booking(booking_id: str, db: Session = Depends(get_db)):
    return services.booking_payload(db, _get_booking(db, booking_id))


@router.get("/{booking_id}/events")
def get_booking_events(booking_id: str, db: Session = Depends(get_db)) -> List[dict]:
    booking = _get_booking(db, booking_id)
    return [e.to_dict() for e in booking.events]


# --------------------------------------------------------------------------
# Driver actions
# --------------------------------------------------------------------------

@router.post("/{booking_id}/accept")
async def accept_booking(
    booking_id: str,
    body: Optional[schemas.AcceptBookingRequest] = None,
    driver_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """Driver takes the job. Accepts the driver id in the body or the query string."""
    booking = _get_booking(db, booking_id)
    resolved_driver_id = (body.driver_id if body else None) or driver_id
    if not resolved_driver_id:
        raise HTTPException(status_code=422, detail="driver_id is required.")

    driver = db.get(models.Driver, resolved_driver_id)
    if driver is None:
        raise HTTPException(status_code=404, detail="Driver not found.")

    if booking.status in models.TERMINAL_STATUSES:
        raise HTTPException(status_code=409, detail="This booking is already closed.")

    if booking.driver_id and booking.driver_id != resolved_driver_id:
        raise HTTPException(status_code=409, detail="Another ambulance already accepted this request.")

    booking.driver_id = driver.driver_id
    booking.ambulance_number = driver.ambulance_number
    booking.status = "ACCEPTED"
    booking.accepted_at = models.utcnow()

    if not booking.hospital_id and driver.home_hospital_id:
        booking.hospital_id = driver.home_hospital_id

    driver.status = models.DRIVER_BUSY

    services.record_event(
        db, booking, "booking_accepted",
        message=f"{driver.driver_name} ({driver.ambulance_number}) accepted the request.",
        actor_role="driver", actor_id=driver.driver_id,
    )
    db.commit()
    db.refresh(booking)

    await services.broadcast_booking(db, booking, "booking_accepted")

    # Tell the other drivers this request is gone so it disappears from their queue.
    await manager.send_to_role(
        "driver",
        make_event("booking_taken", {"booking_id": booking.booking_id, "driver_id": driver.driver_id}),
    )
    # And tell the hospital an ambulance is now assigned to an incoming patient.
    await services.broadcast_booking(db, booking, "ambulance_assigned")

    return services.booking_payload(db, booking)


@router.post("/{booking_id}/reject")
async def reject_booking(
    booking_id: str,
    body: Optional[schemas.AcceptBookingRequest] = None,
    driver_id: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    """
    A driver passes on a request. The booking stays REQUESTED and open to the
    rest of the fleet; only that driver's dashboard clears it.
    """
    booking = _get_booking(db, booking_id)
    resolved_driver_id = (body.driver_id if body else None) or driver_id

    services.record_event(
        db, booking, "booking_rejected",
        message="Driver declined the request.",
        actor_role="driver", actor_id=resolved_driver_id,
    )
    db.commit()
    return {"booking_id": booking.booking_id, "status": booking.status, "rejected_by": resolved_driver_id}


# --------------------------------------------------------------------------
# Status transitions (driver and hospital both use this)
# --------------------------------------------------------------------------

@router.post("/{booking_id}/status")
async def update_booking_status(
    booking_id: str,
    body: Optional[schemas.BookingStatusRequest] = None,
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    booking = _get_booking(db, booking_id)
    new_status = ((body.status if body else None) or status or "").upper()

    if new_status not in models.BOOKING_STATUSES:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown status '{new_status}'. Valid: {', '.join(models.BOOKING_STATUSES)}.",
        )

    if booking.status in models.TERMINAL_STATUSES:
        raise HTTPException(status_code=409, detail="This booking is already closed.")

    booking.status = new_status
    if body and body.hospital_id:
        booking.hospital_id = body.hospital_id

    if new_status == "COMPLETED":
        booking.completed_at = models.utcnow()
        booking.hospital_state = "COMPLETED"
        services.release_driver_if_free(db, booking.driver_id)
    elif new_status == "AT_HOSPITAL" and booking.hospital_state == "PENDING":
        booking.hospital_state = "RECEIVING_PATIENT"

    services.record_event(
        db, booking, services.event_name_for_status(new_status),
        message=(body.note if body else None) or f"Status changed to {new_status}.",
        actor_role=(body.actor_role if body else None),
        actor_id=(body.actor_id if body else None),
    )
    db.commit()
    db.refresh(booking)

    await services.broadcast_booking(db, booking, services.event_name_for_status(new_status))
    # A second, generic event so dashboards can listen for just one name if they prefer.
    await services.broadcast_booking(db, booking, "booking_status_updated")

    if new_status == "COMPLETED" and booking.driver_id:
        driver = db.get(models.Driver, booking.driver_id)
        if driver is not None:
            await manager.broadcast(make_event("driver_status_updated", driver.to_dict()))

    return services.booking_payload(db, booking)


@router.post("/{booking_id}/hospital-state")
async def update_hospital_state(
    booking_id: str,
    body: schemas.HospitalStateRequest,
    db: Session = Depends(get_db),
):
    """
    Hospital-side preparation status: READY / RECEIVING_PATIENT /
    PATIENT_ARRIVED / COMPLETED. Citizen and driver see it immediately.
    """
    booking = _get_booking(db, booking_id)
    state = (body.hospital_state or "").upper()

    if state not in models.HOSPITAL_STATES:
        raise HTTPException(
            status_code=422,
            detail=f"Unknown hospital state '{state}'. Valid: {', '.join(models.HOSPITAL_STATES)}.",
        )

    booking.hospital_state = state
    if body.hospital_id:
        booking.hospital_id = body.hospital_id

    # Keep the main booking status in step where the meaning is unambiguous.
    if state == "PATIENT_ARRIVED" and booking.status not in models.TERMINAL_STATUSES:
        booking.status = "AT_HOSPITAL"
    elif state == "COMPLETED" and booking.status not in models.TERMINAL_STATUSES:
        booking.status = "COMPLETED"
        booking.completed_at = models.utcnow()
        services.release_driver_if_free(db, booking.driver_id)

    services.record_event(
        db, booking, "hospital_state_updated",
        message=body.note or f"Hospital set state to {state}.",
        actor_role="hospital", actor_id=body.hospital_id,
    )
    db.commit()
    db.refresh(booking)

    await services.broadcast_booking(db, booking, "hospital_state_updated")
    await services.broadcast_booking(db, booking, "booking_status_updated")
    return services.booking_payload(db, booking)


@router.post("/{booking_id}/cancel")
async def cancel_booking(
    booking_id: str,
    body: Optional[schemas.CancelBookingRequest] = None,
    db: Session = Depends(get_db),
):
    booking = _get_booking(db, booking_id)
    if booking.status in models.TERMINAL_STATUSES:
        raise HTTPException(status_code=409, detail="This booking is already closed.")

    booking.status = "CANCELLED"
    booking.completed_at = models.utcnow()
    services.release_driver_if_free(db, booking.driver_id)

    services.record_event(
        db, booking, "booking_cancelled",
        message=(body.reason if body else None) or "Booking cancelled.",
        actor_role=(body.actor_role if body else None),
        actor_id=(body.actor_id if body else None),
    )
    db.commit()
    db.refresh(booking)

    await services.broadcast_booking(db, booking, "booking_cancelled", include_all_drivers=True)
    await services.broadcast_booking(db, booking, "booking_status_updated")
    return services.booking_payload(db, booking)
